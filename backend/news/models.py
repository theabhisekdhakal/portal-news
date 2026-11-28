from django.conf import settings
from django.db import models

from common.models import Edition, TimeStampedModel
from locations.models import Ward


class Category(TimeStampedModel):
    name = models.CharField(max_length=100)
    name_np = models.CharField(max_length=100, blank=True)
    slug = models.SlugField(max_length=120)
    parent = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='children')
    edition = models.CharField(max_length=2, choices=Edition.choices, default=Edition.EN)
    # Superadmin-managed: whether the category is a main section in the header
    # menu (and the top of the footer list), and its position there.
    show_in_menu = models.BooleanField(default=False)
    menu_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['name']
        verbose_name_plural = 'categories'
        indexes = [models.Index(fields=['edition'])]
        constraints = [
            # Each edition has its own category rows (e.g. separate "politics"
            # per edition), so the slug is unique per edition, not globally.
            models.UniqueConstraint(fields=['slug', 'edition'], name='unique_category_slug_per_edition'),
        ]

    def __str__(self):
        return self.name


class Tag(TimeStampedModel):
    name = models.CharField(max_length=50)
    slug = models.SlugField(max_length=60, unique=True)

    def __str__(self):
        return self.name


# Categories with their own homepage sidebar section (the frontend's
# DEDICATED_SECTION_SLUGS) — commentary, never breaking news. Their posts
# are never saved as breaking (serializers.py turns that into an emergency
# publish) and never shown on the breaking bar (selectors.py).
NEVER_BREAKING_CATEGORY_SLUGS = ['blog', 'opinion', 'editorial']


class News(TimeStampedModel):
    class Status(models.TextChoices):
        """`pending_review`/`rejected` back the ward-reporter -> district-reporter
        approval flow: a ward reporter submits `draft` -> `pending_review`, then
        a district reporter moves it to `published` or `rejected` (see
        views.py::NewsViewSet.review)."""

        DRAFT = 'draft', 'Draft'
        PENDING_REVIEW = 'pending_review', 'Pending review'
        PUBLISHED = 'published', 'Published'
        REJECTED = 'rejected', 'Rejected'
        ARCHIVED = 'archived', 'Archived'

    class ScopeLevel(models.TextChoices):
        WARD = 'ward', 'Ward'
        DISTRICT = 'district', 'District'
        PROVINCE = 'province', 'Province'
        NATIONAL = 'national', 'National'
        INTERNATIONAL = 'international', 'International'

    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='articles')
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='articles')
    ward = models.ForeignKey(Ward, on_delete=models.SET_NULL, null=True, blank=True, related_name='news')
    scope_level = models.CharField(max_length=20, choices=ScopeLevel.choices, default=ScopeLevel.NATIONAL)
    tags = models.ManyToManyField(Tag, blank=True, related_name='news')
    edition = models.CharField(max_length=2, choices=Edition.choices, default=Edition.EN)
    title = models.CharField(max_length=255)
    title_np = models.CharField(max_length=255, blank=True)
    # The deck shown directly under the headline — on the article page and
    # on every news card. Blank for a breaking headline (and older articles).
    subheading = models.CharField(max_length=300, blank=True)
    subheading_np = models.CharField(max_length=300, blank=True)
    slug = models.SlugField(max_length=280)
    # Blank only for a breaking headline — published before its details are
    # written (NewsWriteSerializer.validate requires it for everything else).
    body = models.TextField(blank=True)
    body_np = models.TextField(blank=True)
    cover_image = models.ImageField(upload_to='news/covers/', blank=True, null=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    # Set once a district reporter (or superadmin) reviews a `pending_review` submission.
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_articles',
    )
    review_note = models.TextField(blank=True)
    views = models.PositiveIntegerField(default=0)
    published_at = models.DateTimeField(null=True, blank=True)
    # A breaking story heads the site's breaking bar while it is one of its
    # edition's BREAKING_LIMIT newest (by `breaking_at`); a newer one pushes
    # it off into its category's normal feed (see selectors.py::breaking_news).
    is_breaking = models.BooleanField(default=False)
    breaking_at = models.DateTimeField(null=True, blank=True)
    # An emergency story skips review and goes live straight away in its own
    # category feed — unlike a breaking one, it never touches the breaking
    # bar. Kept on the article so reviewers can see it bypassed them.
    is_emergency = models.BooleanField(default=False)
    # A banner story heads the homepage banner (any category) while it is one
    # of its edition's BANNER_LIMIT newest (by `banner_at`); a newer one pushes
    # it back into its category's normal feed (see selectors.py::banner_news).
    # Unlike breaking, it still goes through review — `banner_at` is stamped
    # once it is both banner and published.
    is_banner = models.BooleanField(default=False)
    banner_at = models.DateTimeField(null=True, blank=True)

    class DetailsStatus(models.TextChoices):
        NONE = '', 'None'
        PENDING_REVIEW = 'pending_review', 'Pending review'
        REJECTED = 'rejected', 'Rejected'

    # A breaking headline goes live without review, but its details don't
    # when they come from a reporter who needs review: they wait here (the
    # live `body` untouched, so the headline stays on the bar) until a
    # reviewer approves them into `body`/`body_np` — see
    # serializers.py::NewsWriteSerializer.validate and views.py::NewsViewSet.review.
    details_body = models.TextField(blank=True)
    details_body_np = models.TextField(blank=True)
    details_status = models.CharField(max_length=20, choices=DetailsStatus.choices, blank=True, default='')

    class Meta:
        ordering = ['-published_at', '-created_at']
        verbose_name_plural = 'news'
        indexes = [
            models.Index(fields=['scope_level']),
            models.Index(fields=['status']),
            models.Index(fields=['published_at']),
            models.Index(fields=['scope_level', 'published_at']),
            models.Index(fields=['ward', 'published_at']),
            models.Index(fields=['edition', 'status', 'published_at']),
            models.Index(fields=['edition', 'is_breaking', 'breaking_at']),
            models.Index(fields=['edition', 'is_banner', 'banner_at']),
        ]
        constraints = [
            models.UniqueConstraint(fields=['slug', 'edition'], name='unique_news_slug_per_edition'),
        ]

    def __str__(self):
        return self.title



class NewsImage(TimeStampedModel):
    """One more photo in an article, besides its `cover_image`. The article
    page spreads them, in `order`, between the body's paragraphs. Like the
    title, `caption` carries the Nepali text on the Nepali edition too."""

    news = models.ForeignKey(News, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='news/images/')
    caption = models.CharField(max_length=255, blank=True)
    caption_np = models.CharField(max_length=255, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f'{self.news} — photo {self.order + 1}'


class Comment(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    news = models.ForeignKey(News, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='comments')
    body = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Comment by {self.user} on {self.news}'
