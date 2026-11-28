from uuid import uuid4

from django.db.models import Max
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers

from accounts.serializers import ReporterProfileSerializer
from common.models import Edition
from .models import NEVER_BREAKING_CATEGORY_SLUGS, Category, Comment, News, NewsImage, Tag

# `news/mine/`, `news/all/`, `news/review-queue/`, `news/breaking/`, `news/banner/` and `news/followed/` are list routes on
# NewsViewSet — an article with one of these slugs could never be reached at
# `news/{slug}/`.
# Photos an article may carry besides its cover image.
MAX_NEWS_IMAGES = 20
RESERVED_SLUGS = {'mine', 'all', 'review-queue', 'breaking', 'banner', 'followed'}
LOCATION_SCOPES = {News.ScopeLevel.WARD, News.ScopeLevel.DISTRICT, News.ScopeLevel.PROVINCE}


class CategorySerializer(serializers.ModelSerializer):
    """Public read, and the superadmin's category create/edit. `slug` may be
    left blank on create — it's derived from `name`. `parent` must be a
    top-level category of the same edition (the tree is two levels deep)."""

    slug = serializers.SlugField(max_length=120, required=False, allow_blank=True)

    class Meta:
        model = Category
        fields = ['id', 'name', 'name_np', 'slug', 'parent', 'edition', 'show_in_menu', 'menu_order']
        # The (slug, edition) uniqueness is checked in validate() instead — DRF's
        # generated validator would make `slug` required.
        validators = []

    def validate(self, attrs):
        instance = self.instance
        edition = attrs.get('edition', instance.edition if instance else None)
        name = attrs.get('name', instance.name if instance else '')

        if 'slug' in attrs or not instance:
            slug = slugify(attrs.get('slug') or '') or slugify(name)
            if not slug:
                raise serializers.ValidationError({'slug': ['Enter a slug (letters, numbers, hyphens) — the name has none to derive one from.']})
            attrs['slug'] = slug
        slug = attrs.get('slug', instance.slug if instance else '')
        clash = Category.objects.filter(slug=slug, edition=edition)
        if instance:
            clash = clash.exclude(pk=instance.pk)
        if clash.exists():
            raise serializers.ValidationError({'slug': ['This edition already has a category with this slug.']})

        parent = attrs.get('parent', instance.parent if instance else None)
        if parent is not None:
            if instance and parent.pk == instance.pk:
                raise serializers.ValidationError({'parent': ['A category cannot be its own parent.']})
            if parent.edition != edition:
                raise serializers.ValidationError({'parent': ['The parent must be in the same edition.']})
            if parent.parent_id is not None:
                raise serializers.ValidationError({'parent': ['The parent must be a top-level category.']})
            if instance and instance.children.exists():
                raise serializers.ValidationError({'parent': ['This category has sub-categories, so it must stay top-level.']})
        return attrs


class CategoryTreeSerializer(serializers.ModelSerializer):
    children = CategorySerializer(many=True, read_only=True)

    class Meta:
        model = Category
        fields = ['id', 'name', 'name_np', 'slug', 'edition', 'show_in_menu', 'menu_order', 'children']


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ['id', 'name', 'slug']


class NewsImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsImage
        fields = ['id', 'image', 'caption', 'caption_np', 'order']


class AuthorSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    full_name = serializers.CharField()
    full_name_np = serializers.CharField()
    # Reporters' public photo lives on ReporterProfile.photo (set when the
    # superadmin creates them), so fall back to it when the account has no
    # avatar of its own — list cards show it as the byline picture.
    avatar = serializers.SerializerMethodField()
    # A superadmin's article is published by the desk, not a named reporter —
    # clients show the site's own masthead instead of a personal byline.
    is_superadmin = serializers.SerializerMethodField()

    def get_avatar(self, user):
        image = user.avatar
        if not image:
            profile = getattr(user, 'reporter_profile', None)
            image = profile.photo if profile else None
        if not image:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(image.url) if request else image.url

    def get_is_superadmin(self, user):
        return user.is_superuser or getattr(getattr(user, 'role', None), 'name', None) == 'superadmin'


def _excerpt(text, length=160):
    """Plain-text body -> a word-boundary-truncated summary for list views."""
    text = ' '.join(text.split())
    if len(text) <= length:
        return text
    return text[:length].rsplit(' ', 1)[0] + '…'


def _unique_slug(title, edition):
    """ASCII slug from the title, unique within the edition. A Devanagari-only
    title slugifies to nothing (slugs stay ASCII so they match the URL
    patterns), so those fall back to a short random suffix."""
    base = slugify(title)[:240]
    if not base or base in RESERVED_SLUGS:
        base = f'{base or "news"}-{uuid4().hex[:8]}'
    slug, n = base, 2
    while News.objects.filter(slug=slug, edition=edition).exists():
        slug, n = f'{base}-{n}', n + 1
    return slug


class NewsListSerializer(serializers.ModelSerializer):
    author = AuthorSummarySerializer(read_only=True)
    category = CategorySerializer(read_only=True)
    excerpt = serializers.SerializerMethodField()
    excerpt_np = serializers.SerializerMethodField()

    class Meta:
        model = News
        fields = [
            'id', 'title', 'title_np', 'subheading', 'subheading_np', 'slug', 'cover_image', 'edition',
            'category', 'author', 'ward', 'scope_level', 'status', 'published_at', 'views',
            'is_breaking', 'breaking_at', 'is_emergency', 'is_banner', 'banner_at', 'excerpt', 'excerpt_np',
            'details_status',
        ]

    def get_excerpt(self, obj):
        return _excerpt(obj.body)

    def get_excerpt_np(self, obj):
        return _excerpt(obj.body_np) if obj.body_np else ''


class NewsDetailSerializer(serializers.ModelSerializer):
    author = AuthorSummarySerializer(read_only=True)
    category = CategorySerializer(read_only=True)
    tags = TagSerializer(many=True, read_only=True)
    images = NewsImageSerializer(many=True, read_only=True)
    reporter_profile = serializers.SerializerMethodField()
    reviewed_by = AuthorSummarySerializer(read_only=True)

    class Meta:
        model = News
        fields = [
            'id', 'title', 'title_np', 'subheading', 'subheading_np', 'slug', 'body', 'body_np', 'cover_image', 'edition',
            'category', 'tags', 'author', 'reporter_profile', 'ward', 'scope_level',
            'status', 'reviewed_by', 'review_note', 'views', 'published_at',
            'is_breaking', 'breaking_at', 'is_emergency', 'is_banner', 'banner_at', 'created_at', 'updated_at',
            'details_body', 'details_body_np', 'details_status', 'images',
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Breaking details still under review are for the newsroom only —
        # never shown to a reader of the live headline.
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        role = getattr(getattr(user, 'role', None), 'name', None)
        if not (user and user.is_authenticated and (user.is_superuser or role in ('reporter', 'superadmin'))):
            data.pop('details_body')
            data.pop('details_body_np')
        return data

    def get_reporter_profile(self, obj):
        profile = getattr(obj.author, 'reporter_profile', None)
        return ReporterProfileSerializer(profile, context=self.context).data if profile else None


# The only statuses a reporter who needs review may set on a non-breaking article.
UNREVIEWED_STATUSES = {News.Status.DRAFT, News.Status.PENDING_REVIEW}


def _can_publish(user):
    """Only a superadmin publishes directly. Every reporter needs a review
    first: a ward reporter's goes to their district reporter (and the
    superadmin), a district, national or international reporter's to the
    superadmin alone (see selectors.py::review_queue)."""
    return user.is_superuser or getattr(getattr(user, 'role', None), 'name', None) == 'superadmin'


class NewsWriteSerializer(serializers.ModelSerializer):
    # Optional on create — generated from the title when omitted (see `_unique_slug`).
    slug = serializers.SlugField(max_length=280, required=False, allow_blank=True)
    # Only read on create, and only for a superadmin: a reporter's articles
    # always go to their own account's edition (see `validate`).
    edition = serializers.ChoiceField(choices=Edition.choices, required=False)
    # More photos besides the cover (see NewsImage). New uploads, each with the
    # caption at the same position in `image_captions`, go after the kept ones.
    images = serializers.ListField(child=serializers.ImageField(), required=False, write_only=True)
    image_captions = serializers.ListField(
        child=serializers.CharField(max_length=255, allow_blank=True), required=False, write_only=True,
    )
    # Comma-separated ids of the existing photos to keep, in their new order,
    # captioned by `keep_image_captions` — every other photo is deleted. `''`
    # deletes them all; leaving it out leaves the photos as they are. A string
    # rather than a list so that "none" survives multipart, which drops empty lists.
    keep_images = serializers.CharField(required=False, allow_blank=True, write_only=True)
    keep_image_captions = serializers.ListField(
        child=serializers.CharField(max_length=255, allow_blank=True), required=False, write_only=True,
    )

    class Meta:
        model = News
        fields = [
            'id', 'title', 'title_np', 'subheading', 'subheading_np', 'slug', 'body', 'body_np', 'cover_image', 'edition',
            'category', 'tags', 'ward', 'scope_level', 'status', 'published_at', 'is_breaking',
            'is_emergency', 'is_banner', 'images', 'image_captions', 'keep_images', 'keep_image_captions',
        ]
        # Drops the auto-generated (slug, edition) UniqueTogetherValidator, which
        # would make both fields required — `validate` enforces it instead.
        validators = []

    def validate_keep_images(self, value):
        try:
            return [int(part) for part in value.split(',') if part.strip()]
        except ValueError:
            raise serializers.ValidationError('A list of photo ids, separated by commas.')

    def validate(self, attrs):
        instance = self.instance
        user = self.context['request'].user

        kept = attrs.get('keep_images')
        if kept is None:
            kept = list(instance.images.values_list('id', flat=True)) if instance else []
        elif instance is not None:
            owned = set(instance.images.values_list('id', flat=True))
            kept = [i for i in kept if i in owned]
        if len(kept) + len(attrs.get('images', [])) > MAX_NEWS_IMAGES:
            raise serializers.ValidationError({'images': [f'An article can have at most {MAX_NEWS_IMAGES} photos.']})

        if instance is None:
            edition = user.edition or attrs.get('edition')
            if not edition:
                raise serializers.ValidationError({'edition': ['This field is required.']})
            attrs['edition'] = edition
        else:
            attrs.pop('edition', None)  # an article never moves between editions
            edition = instance.edition

        category = attrs.get('category')
        if category is not None and category.edition != edition:
            raise serializers.ValidationError({'category': ['This category belongs to the other edition.']})

        scope_level = attrs.get('scope_level', getattr(instance, 'scope_level', News.ScopeLevel.NATIONAL))
        ward = attrs['ward'] if 'ward' in attrs else getattr(instance, 'ward', None)
        if scope_level in LOCATION_SCOPES and ward is None:
            raise serializers.ValidationError({'ward': [f'A {scope_level}-scoped article needs a ward.']})

        slug = attrs.get('slug')
        if instance is None and not slug:
            attrs['slug'] = _unique_slug(attrs['title'], edition)
        elif slug and slug != getattr(instance, 'slug', None):
            taken = News.objects.filter(slug=slug, edition=edition).exists()
            if taken or slug in RESERVED_SLUGS:
                raise serializers.ValidationError({'slug': ['An article with this slug already exists in this edition.']})
        elif instance is not None:
            attrs.pop('slug', None)  # blank/unchanged on an update — keep the existing one

        # A Blog/Opinion/Editorial post is never breaking news: a request to
        # publish one as breaking goes live as an emergency instead — straight
        # into its own section, skipping review the same way — and any
        # breaking flag it already had is cleared.
        final_category = category if category is not None else getattr(instance, 'category', None)
        if final_category is not None and final_category.slug in NEVER_BREAKING_CATEGORY_SLUGS:
            if attrs.get('is_breaking'):
                attrs['is_emergency'] = True
            attrs['is_breaking'] = False
            attrs['breaking_at'] = None

        # A breaking headline may go out before its details are written;
        # every other article needs a body. One taken off the bar before then
        # (it has a `breaking_at`) may stay headline-only — the feeds leave out
        # a story without a body (selectors.py), so it is just hidden.
        is_breaking = attrs.get('is_breaking', getattr(instance, 'is_breaking', False))
        body = attrs['body'] if 'body' in attrs else getattr(instance, 'body', '')
        body_np = attrs['body_np'] if 'body_np' in attrs else getattr(instance, 'body_np', '')
        if not is_breaking and not body.strip() and not getattr(instance, 'breaking_at', None):
            raise serializers.ValidationError({'body': ['This field may not be blank.']})

        # Writing a breaking story's details takes it off the bar: it then
        # joins its category as a full article. A reporter's details only go
        # live once reviewed, so for them this happens on approval instead
        # (views.py::NewsViewSet.review).
        if instance is not None and is_breaking and _can_publish(user) and (body.strip() or body_np.strip()):
            attrs['is_breaking'] = False
            is_breaking = False

        # A banner story is a full article with a photo (the banner card is
        # built around it), and it heads either the breaking bar or the
        # banner, never both. Taking it off the banner clears its stamp, so
        # putting it back later puts it at the front again.
        is_banner = attrs.get('is_banner', getattr(instance, 'is_banner', False))
        if is_banner:
            if is_breaking:
                raise serializers.ValidationError(
                    {'is_banner': ['Breaking news goes on the breaking bar — it cannot also be banner news.']},
                )
            if not (attrs.get('cover_image') or getattr(instance, 'cover_image', None)):
                raise serializers.ValidationError({'cover_image': ['Banner news needs a cover image.']})
        elif 'is_banner' in attrs:
            attrs['banner_at'] = None

        # No reporter — ward, district, national or international — can publish (or
        # reject/archive) on their own — every story goes through review
        # (selectors.py::review_queue). Two exceptions go live straight away:
        # a breaking headline (onto the breaking bar) and an emergency story
        # (into its normal category feed — it needs a body like any article).
        # Editing an already-approved story sends it back to review rather
        # than letting the changes go live unchecked.
        # A breaking headline goes live at once, but from a reporter who needs
        # review its details don't: new body text is held as pending details
        # for the same reviewers as any submission (selectors.py::review_queue)
        # while the live body — empty for a headline-only story — stays as is.
        if is_breaking and not _can_publish(user):
            live_body = getattr(instance, 'body', '')
            live_body_np = getattr(instance, 'body_np', '')
            new_body = attrs.pop('body', live_body)
            new_body_np = attrs.pop('body_np', live_body_np)
            changed = new_body != live_body or new_body_np != live_body_np
            if changed and (new_body.strip() or new_body_np.strip()):
                attrs['details_body'] = new_body
                attrs['details_body_np'] = new_body_np
                attrs['details_status'] = News.DetailsStatus.PENDING_REVIEW

        is_emergency = attrs.get('is_emergency', False)
        if not _can_publish(user) and not is_breaking and not is_emergency:
            if attrs.get('status', News.Status.DRAFT) not in UNREVIEWED_STATUSES:
                raise serializers.ValidationError(
                    {'status': ['Submit it for review — it is published once a reviewer approves it.']},
                )
            if 'status' not in attrs and instance is not None and instance.status not in UNREVIEWED_STATUSES:
                attrs['status'] = News.Status.PENDING_REVIEW

        status = attrs.get('status', getattr(instance, 'status', None))
        going_published = attrs.get('status') == News.Status.PUBLISHED
        already_published_at = attrs.get('published_at') or (instance and instance.published_at)
        if going_published and not already_published_at:
            attrs['published_at'] = timezone.now()
        # The breaking bar orders by when a story went breaking, so it is
        # stamped once, the first time it is both breaking and published.
        if is_breaking and status == News.Status.PUBLISHED and not getattr(instance, 'breaking_at', None):
            attrs['breaking_at'] = timezone.now()
        # The banner orders the same way, stamped the first time it is both
        # banner and published (or on approval — views.py::NewsViewSet.review).
        if is_banner and status == News.Status.PUBLISHED and not getattr(instance, 'banner_at', None):
            attrs['banner_at'] = timezone.now()
        return attrs

    def create(self, validated_data):
        photos = self._pop_photos(validated_data)
        instance = super().create(validated_data)
        self._save_photos(instance, *photos)
        return instance

    def update(self, instance, validated_data):
        photos = self._pop_photos(validated_data)
        instance = super().update(instance, validated_data)
        self._save_photos(instance, *photos)
        return instance

    @staticmethod
    def _pop_photos(data):
        return (
            data.pop('images', []), data.pop('image_captions', []),
            data.pop('keep_images', None), data.pop('keep_image_captions', []),
        )

    @staticmethod
    def _save_photos(instance, new, new_captions, keep, keep_captions):
        nepali = instance.edition == Edition.NE

        def captioned(text):
            return {'caption': text.strip(), 'caption_np': text.strip() if nepali else ''}

        def caption_at(captions, index):
            return captions[index] if index < len(captions) else ''

        if keep is None:
            top = instance.images.aggregate(top=Max('order'))['top']
            next_order = 0 if top is None else top + 1
        else:
            existing = {image.id: image for image in instance.images.all()}
            instance.images.exclude(id__in=keep).delete()
            next_order = 0
            for index, image_id in enumerate(keep):
                image = existing.get(image_id)
                if image is None:
                    continue
                image.order = next_order
                for field, value in captioned(caption_at(keep_captions, index)).items():
                    setattr(image, field, value)
                image.save(update_fields=['order', 'caption', 'caption_np', 'updated_at'])
                next_order += 1
        for index, file in enumerate(new):
            NewsImage.objects.create(
                news=instance, image=file, order=next_order + index, **captioned(caption_at(new_captions, index)),
            )
        # The response re-reads `images` — drop any list prefetched before the change.
        getattr(instance, '_prefetched_objects_cache', {}).pop('images', None)

    def to_representation(self, instance):
        # A write answers with the same shape as GET /news/{slug}/, so clients
        # don't need a follow-up read to learn the generated slug, edition, etc.
        return NewsDetailSerializer(instance, context=self.context).data


class NewsReviewSerializer(serializers.Serializer):
    """Body of `POST /news/{slug}/review/` — a district reporter's decision."""

    decision = serializers.ChoiceField(choices=['approved', 'rejected'])
    note = serializers.CharField(required=False, allow_blank=True, default='')


class CommentSerializer(serializers.ModelSerializer):
    user = AuthorSummarySerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'news', 'user', 'body', 'status', 'created_at']
        read_only_fields = ['news', 'user', 'status']


class CommentModerationSerializer(serializers.ModelSerializer):
    """Superadmin moderation — same shape as `CommentSerializer`, but `status`
    is the one writable field (and the body can't be edited)."""

    user = AuthorSummarySerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'news', 'user', 'body', 'status', 'created_at']
        read_only_fields = ['news', 'user', 'body']
