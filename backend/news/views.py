from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, mixins, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.filters import SearchFilter
from rest_framework.response import Response

from common.edition import optional_edition, require_edition
from common.permissions import IsDistrictReporter, IsOwnerOrReadOnly, IsReporter, IsReporterOrReadOnly, IsSuperadmin, IsSuperadminOrReadOnly
from locations.models import Ward
from .filters import NewsFilter
from .models import Category, Comment, News, Tag
from .selectors import (
    all_articles,
    articles_by_author,
    banner_news,
    breaking_news,
    comments_for_moderation,
    followed_news,
    location_ranked_feed,
    review_queue,
)
from .serializers import (
    CategorySerializer,
    CategoryTreeSerializer,
    CommentModerationSerializer,
    CommentSerializer,
    NewsDetailSerializer,
    NewsListSerializer,
    NewsReviewSerializer,
    NewsWriteSerializer,
    TagSerializer,
)


class CategoryViewSet(viewsets.ModelViewSet):
    """Public read (`?edition=` required); the superadmin creates, edits and
    deletes categories. Deleting one that still has articles is refused —
    `News.category` cascades, so it would silently delete those articles."""

    serializer_class = CategorySerializer
    permission_classes = [IsSuperadminOrReadOnly]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return Category.objects.filter(edition=require_edition(self.request))

    def perform_destroy(self, instance):
        count = instance.articles.count() + News.objects.filter(category__parent=instance).count()
        if count:
            raise ValidationError({'detail': f'This category still has {count} article(s). Move or delete them first.'})
        instance.delete()

    def list(self, request, *args, **kwargs):
        top_level = self.get_queryset().filter(parent__isnull=True)
        serializer = CategoryTreeSerializer(top_level, many=True)
        return Response(serializer.data)


class TagViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    permission_classes = [permissions.AllowAny]


class NewsViewSet(viewsets.ModelViewSet):
    lookup_field = 'slug'
    permission_classes = [IsReporterOrReadOnly, IsOwnerOrReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter]
    # `ward` is deliberately not a filter — list() uses it to drive the
    # location-ranked feed instead of an exact-match filter (see below).
    filterset_class = NewsFilter
    search_fields = ['title', 'title_np', 'subheading', 'subheading_np', 'body', 'body_np', 'category__name', 'category__name_np', 'tags__name']

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and (user.is_superuser or getattr(getattr(user, 'role', None), 'name', None) in ('reporter', 'superadmin')):
            qs = News.objects.select_related('author__role', 'author__reporter_profile', 'category').prefetch_related('tags', 'images')
        else:
            qs = News.objects.filter(status=News.Status.PUBLISHED).select_related('author__role', 'author__reporter_profile', 'category').prefetch_related('tags', 'images')
        # A slug is only unique within its edition, so a detail lookup needs
        # one: the explicit `?edition=`, else the caller's own account edition
        # (a superadmin has none and must always pass the param).
        edition = optional_edition(self.request) or (user.edition if user.is_authenticated else None)
        return qs.filter(edition=edition) if edition else qs

    def get_serializer_class(self):
        if self.action in ('list', 'mine', 'all_articles', 'review_queue', 'breaking', 'banner', 'followed'):
            return NewsListSerializer
        if self.action in ('create', 'update', 'partial_update'):
            return NewsWriteSerializer
        return NewsDetailSerializer

    def _paginated(self, queryset):
        queryset = self.filter_queryset(queryset)
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page is not None else queryset, many=True)
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)

    def list(self, request, *args, **kwargs):
        edition = require_edition(request)
        ward_id = request.query_params.get('ward')
        if ward_id:
            ward = get_object_or_404(Ward, pk=ward_id)
        elif request.user.is_authenticated and request.user.ward_id:
            # No explicit ?ward= given — default to the reader's saved location
            # preference, so their local news leads the feed automatically.
            ward = request.user.ward
        else:
            ward = None
        return self._paginated(location_ranked_feed(edition=edition, ward=ward))

    @action(detail=False, permission_classes=[permissions.AllowAny])
    def breaking(self, request):
        """The edition's breaking bar — its newest BREAKING_LIMIT breaking
        headlines, newest first, the same for every reader. Not paginated."""
        articles = breaking_news(require_edition(request))
        return Response(self.get_serializer(articles, many=True).data)

    @action(detail=False, permission_classes=[permissions.AllowAny])
    def banner(self, request):
        """The edition's homepage banner — its newest BANNER_LIMIT banner
        stories (any category), newest first, the same for every reader. Not paginated."""
        articles = banner_news(require_edition(request))
        return Response(self.get_serializer(articles, many=True).data)

    @action(detail=False, permission_classes=[permissions.AllowAny])
    def followed(self, request):
        """Stories a reader follows: `?slugs=a,b,c` (up to FOLLOWED_LIMIT),
        published ones only, headline-only breaking stories included. Doesn't
        count as a view. Not paginated."""
        slugs = [s for s in request.query_params.get('slugs', '').split(',') if s]
        articles = followed_news(require_edition(request), slugs)
        return Response(self.get_serializer(articles, many=True).data)

    @action(detail=False, permission_classes=[IsReporter])
    def mine(self, request):
        """The calling reporter's own articles, in every status."""
        return self._paginated(articles_by_author(request.user))

    @action(detail=False, url_path='all', permission_classes=[IsSuperadmin])
    def all_articles(self, request):
        """Superadmin overview — every article, optionally narrowed by `?edition=`/`?status=`."""
        return self._paginated(all_articles(edition=optional_edition(request)))

    @action(detail=False, url_path='review-queue', permission_classes=[IsDistrictReporter])
    def review_queue(self, request):
        """Submissions waiting on the calling district reporter's decision."""
        return self._paginated(review_queue(request.user))

    @action(detail=True, methods=['post'], permission_classes=[IsDistrictReporter])
    def review(self, request, slug=None):
        """Approve (publish) or reject a `pending_review` submission. Only
        articles in the caller's own review queue can be decided — anything
        else 404s rather than revealing it exists."""
        queue = review_queue(request.user)
        edition = optional_edition(request)
        if edition:
            queue = queue.filter(edition=edition)
        article = get_object_or_404(queue, slug=slug)

        decision = NewsReviewSerializer(data=request.data)
        decision.is_valid(raise_exception=True)

        article.reviewed_by = request.user
        article.review_note = decision.validated_data['note']
        approved = decision.validated_data['decision'] == 'approved'
        if article.details_status == News.DetailsStatus.PENDING_REVIEW:
            # A live breaking headline's details: approving publishes them
            # and takes it off the breaking bar (it then joins its category);
            # rejecting leaves the headline up and hands the details back to
            # the reporter with the note.
            if approved:
                article.body, article.body_np = article.details_body, article.details_body_np
                article.details_body = article.details_body_np = ''
                article.details_status = News.DetailsStatus.NONE
                article.is_breaking = False
            else:
                article.details_status = News.DetailsStatus.REJECTED
            article.save(update_fields=[
                'body', 'body_np', 'details_body', 'details_body_np', 'details_status', 'is_breaking',
                'reviewed_by', 'review_note', 'updated_at',
            ])
            return Response(NewsDetailSerializer(article, context=self.get_serializer_context()).data)
        if approved:
            article.status = News.Status.PUBLISHED
            article.published_at = article.published_at or timezone.now()
            # A story submitted as banner news joins the banner once approved.
            if article.is_banner and not article.banner_at:
                article.banner_at = timezone.now()
        else:
            article.status = News.Status.REJECTED
        article.save(update_fields=['status', 'reviewed_by', 'review_note', 'published_at', 'banner_at', 'updated_at'])
        return Response(NewsDetailSerializer(article, context=self.get_serializer_context()).data)

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        # Only a reader's visit counts — not a reviewer reading a submission.
        if instance.status == News.Status.PUBLISHED:
            News.objects.filter(pk=instance.pk).update(views=F('views') + 1)
            instance.refresh_from_db(fields=['views'])
        serializer = self.get_serializer(instance)
        return Response(serializer.data)


class NewsCommentListCreateView(generics.ListCreateAPIView):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_news(self):
        edition = optional_edition(self.request)
        qs = News.objects.filter(edition=edition) if edition else News.objects
        return get_object_or_404(qs, slug=self.kwargs['slug'])

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Comment.objects.none()
        return Comment.objects.filter(news=self.get_news(), status=Comment.Status.APPROVED).select_related('user')

    def perform_create(self, serializer):
        serializer.save(news=self.get_news(), user=self.request.user)


class CommentModerationViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Superadmin comment moderation — every comment in every status (the
    public per-article list above only ever shows approved ones), and a
    `PATCH` to approve/reject one."""

    queryset = comments_for_moderation()
    serializer_class = CommentModerationSerializer
    permission_classes = [IsSuperadmin]
    filterset_fields = ['status']
    http_method_names = ['get', 'patch', 'head', 'options']
