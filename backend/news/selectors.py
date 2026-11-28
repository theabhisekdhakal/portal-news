from django.db.models import Case, F, IntegerField, Q, Value, When

from accounts.models import ReporterProfile

from .models import NEVER_BREAKING_CATEGORY_SLUGS, Comment, News


BREAKING_LIMIT = 3
BANNER_LIMIT = 3


def _with_relations(qs):
    return qs.select_related('author__role', 'author__reporter_profile', 'category').prefetch_related('tags')


def breaking_news(edition):
    """The edition's breaking bar: its BREAKING_LIMIT newest published
    breaking stories, the same for every reader. Publishing one more pushes
    the oldest off — nothing is flipped, it just stops being in the top N and
    reappears in its category's feed (see `location_ranked_feed`)."""
    return _with_relations(_breaking(edition))[:BREAKING_LIMIT]


def _breaking(edition):
    return (
        News.objects.filter(status=News.Status.PUBLISHED, edition=edition, is_breaking=True)
        .exclude(category__slug__in=NEVER_BREAKING_CATEGORY_SLUGS)
        .order_by('-breaking_at')
    )


def banner_news(edition):
    """The edition's homepage banner: its BANNER_LIMIT newest published
    banner stories, from any category. Like the breaking bar, a newer one
    pushes the oldest off — it reappears in its category's feed."""
    return _with_relations(_banner(edition))[:BANNER_LIMIT]


def _banner(edition):
    return News.objects.filter(status=News.Status.PUBLISHED, edition=edition, is_banner=True).order_by('-banner_at')


FOLLOWED_LIMIT = 20


def followed_news(edition, slugs):
    """The published stories a reader follows (by slug, kept in a cookie by
    the web client) — headline-only ones included, unlike the feed, so the
    reader can see whether each one's details are out yet. Newest first."""
    return _with_relations(
        News.objects.filter(status=News.Status.PUBLISHED, edition=edition, slug__in=slugs[:FOLLOWED_LIMIT]),
    ).order_by('-published_at')


def location_ranked_feed(edition, ward=None):
    """Published articles ordered by locality proximity, then recency, scoped
    to one edition (CLAUDE.md pasted-content Phase 4 — each edition only ever
    shows its own content).

    Ward -> district -> province -> national -> international, matching the
    band order in claude.md §8. District/province matches rely on the
    article's `ward` FK to resolve its district/province (News has no
    separate district/province field).

    Leaves out what is on the breaking bar or the banner right now (it isn't
    repeated in the feed) and any headline-only story whose details haven't been written yet:
    once it drops off the bar, it only joins its category with a body.
    """
    on_breaking_bar = list(_breaking(edition).values_list('pk', flat=True)[:BREAKING_LIMIT])
    on_banner = list(_banner(edition).values_list('pk', flat=True)[:BANNER_LIMIT])
    qs = News.objects.filter(status=News.Status.PUBLISHED, edition=edition).exclude(
        pk__in=on_breaking_bar + on_banner,
    ).exclude(body='').select_related(
        'author__role', 'author__reporter_profile', 'category', 'ward__municipality__district__province',
    ).prefetch_related('tags')

    if ward is None:
        return qs.filter(
            scope_level__in=[News.ScopeLevel.NATIONAL, News.ScopeLevel.INTERNATIONAL],
        ).order_by('-published_at')

    district = ward.municipality.district
    province = district.province

    qs = qs.annotate(
        rank=Case(
            When(scope_level=News.ScopeLevel.WARD, ward=ward, then=Value(0)),
            When(scope_level=News.ScopeLevel.DISTRICT, ward__municipality__district=district, then=Value(1)),
            When(scope_level=News.ScopeLevel.PROVINCE, ward__municipality__district__province=province, then=Value(2)),
            When(scope_level=News.ScopeLevel.NATIONAL, then=Value(3)),
            When(scope_level=News.ScopeLevel.INTERNATIONAL, then=Value(4)),
            default=Value(5),
            output_field=IntegerField(),
        ),
    ).filter(rank__lt=5).order_by('rank', '-published_at')

    return qs


def articles_by_author(author):
    """Every article the given reporter has written, in every status — their
    own dashboard list (drafts and rejected submissions included)."""
    return _with_relations(News.objects.filter(author=author)).order_by('-created_at')


def all_articles(edition=None):
    """Superadmin overview — every status, every author, optionally one edition."""
    qs = _with_relations(News.objects.all())
    if edition:
        qs = qs.filter(edition=edition)
    return qs.order_by('-created_at')


def review_queue(reviewer):
    """Articles waiting on `reviewer`'s approve/reject decision.

    A superadmin reviews everything, and is the only reviewer of a district,
    national or international reporter's own submissions — those never
    appear in any reporter's queue (so a district reporter never approves
    their own story, or a fellow district reporter's). A district reporter reviews their own
    edition's submissions routed to their district: a ward reporter's
    submission goes to the district of the ward reporter's own ward — a
    Kathmandu ward reporter's story reaches only Kathmandu's district
    reporters, whatever ward or scope it is tagged with (a ward reporter with
    no ward of their own is routed by the article's ward). Anyone else's
    submission is routed by the article's `ward` (like
    `location_ranked_feed`), and one with no ward at all (a national or
    international story no single district owns) is open to every district.
    An international reporter reviews nothing (IsDistrictReporter keeps them
    out of the endpoint). A national reporter — or a district reporter with no ward set on
    their own profile, who isn't tied to a district yet — sees their whole
    edition's queue.
    """
    # A submission, or a live breaking headline whose details wait on review.
    qs = _with_relations(
        News.objects.filter(Q(status=News.Status.PENDING_REVIEW) | Q(details_status=News.DetailsStatus.PENDING_REVIEW)),
    ).order_by('created_at')
    if reviewer.is_superuser or getattr(getattr(reviewer, 'role', None), 'name', None) == 'superadmin':
        return qs

    qs = qs.filter(edition=reviewer.edition).exclude(
        author__reporter_profile__level__in=[
            ReporterProfile.Level.DISTRICT, ReporterProfile.Level.NATIONAL, ReporterProfile.Level.INTERNATIONAL,
        ],
    )
    level = getattr(getattr(reviewer, 'reporter_profile', None), 'level', None)
    if level not in ReporterProfile.REVIEWER_LEVELS:
        return qs.none()
    if level == ReporterProfile.Level.NATIONAL or reviewer.ward_id is None:
        return qs
    district_id = reviewer.ward.municipality.district_id
    by_ward_reporter = Q(author__reporter_profile__level=ReporterProfile.Level.WARD)
    qs = qs.annotate(
        review_district=Case(
            When(by_ward_reporter & Q(author__ward__isnull=False), then=F('author__ward__municipality__district_id')),
            default=F('ward__municipality__district_id'),
        ),
    )
    # A ward reporter with no ward of their own falls back to the article's
    # ward (the default branch above), so a Kathmandu-tagged story still
    # reaches Kathmandu's district reporter. Only when neither has a ward is
    # there no district to route to — then it waits for a national reporter
    # or the superadmin rather than landing in every district's queue.
    return qs.filter(Q(review_district=district_id) | (Q(review_district__isnull=True) & ~by_ward_reporter))


def comments_for_moderation():
    """Every comment in every status, newest first — the superadmin's moderation queue."""
    return Comment.objects.select_related('user', 'news').order_by('-created_at')
