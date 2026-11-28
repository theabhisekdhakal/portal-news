from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import ReporterProfile, Role, User
from common.models import Edition
from locations.models import Ward
from news.management.commands.seed_categories import seed_categories
from news.models import News

# Dev-only — every seeded account shares this password so the client can log
# in and try each role/edition immediately. Change it before any real deploy.
DEV_PASSWORD = 'ChangeMe123!'

SAMPLE_NEWS = {
    Edition.EN: [
        {
            'title': 'Parliament Passes New Budget Bill',
            'slug': 'parliament-passes-new-budget-bill',
            'body': (
                'Lawmakers approved the annual budget bill in a late-night session, '
                'clearing the way for new spending on infrastructure and health.'
            ),
            'category_slug': 'politics',
        },
        {
            'title': 'National Cricket Team Wins Series Opener',
            'slug': 'national-cricket-team-wins-series-opener',
            'body': (
                'The national side chased down a modest target with five wickets in '
                'hand to take a 1-0 lead in the three-match series.'
            ),
            'category_slug': 'sports',
        },
    ],
    Edition.NE: [
        {
            'title': 'संसदबाट नयाँ बजेट विधेयक पारित',
            'slug': 'sansadbata-naya-budget-bidheyak-pariit',
            'body': (
                'सांसदहरूले रातको बैठकमा वार्षिक बजेट विधेयक पारित गरेका छन्, जसले पूर्वाधार '
                'र स्वास्थ्य क्षेत्रमा नयाँ खर्चको बाटो खोलेको छ।'
            ),
            'category_slug': 'rajniti',
        },
        {
            'title': 'राष्ट्रिय क्रिकेट टोलीको शृंखलाको पहिलो खेलमा जीत',
            'slug': 'rastriya-cricket-toli-jeet',
            'body': (
                'राष्ट्रिय टोलीले पाँच विकेट बाँकी छँदै लक्ष्य पूरा गर्दै तीन खेलको शृंखलामा '
                '१-० को बढत लियो।'
            ),
            'category_slug': 'khelkud',
        },
    ],
}


class Command(BaseCommand):
    help = (
        'Seed one edition-less superadmin (logs in from either edition), plus one ward '
        'reporter and one district reporter whose same email/password works in both '
        'editions, the standard categories (see news seed_categories) and sample articles. Safe to re-run — passwords '
        'are reset to the dev password every run.'
    )

    def handle(self, *args, **options):
        with transaction.atomic():
            superadmin_role, _ = Role.objects.get_or_create(name=Role.RoleName.SUPERADMIN)
            reporter_role, _ = Role.objects.get_or_create(name=Role.RoleName.REPORTER)

            self.seed_superadmin(superadmin_role)
            # One login per reporter: the same email + password exists as a separate
            # account in each edition, so logging in with edition=en lands on the
            # English portal and edition=ne on the Nepali one. Both reporters share a
            # ward so the district reporter can review the ward reporter's submissions.
            ward = Ward.objects.filter(
                municipality__district__name__icontains='Kathmandu'
            ).order_by('municipality_id', 'ward_number').first()
            for edition in (Edition.EN, Edition.NE):
                district = self.seed_reporter(
                    edition, reporter_role, designation='District Reporter', suffix='district',
                    level=ReporterProfile.Level.DISTRICT, ward=ward,
                )
                self.seed_reporter(
                    edition, reporter_role, designation='Ward Reporter', suffix='reporter',
                    level=ReporterProfile.Level.WARD, ward=ward,
                )
                categories = self.seed_categories(edition)
                self.seed_news(edition, district, categories)

        self.stdout.write(self.style.SUCCESS('Edition seed complete.'))
        self.stdout.write(self.style.WARNING(f'All seeded users share the dev-only password: {DEV_PASSWORD}'))

    def seed_superadmin(self, role):
        user, created = User.objects.get_or_create(
            email='superadmin@newsportal.local',
            edition=None,
            defaults={
                'username': 'superadmin', 'full_name': 'Super Admin',
                'role': role, 'is_staff': True, 'is_superuser': True,
            },
        )
        user.set_password(DEV_PASSWORD)
        user.is_active = True
        user.save(update_fields=['password', 'is_active'])
        self.stdout.write(f'  superadmin: {user.email} ({"created" if created else "exists"})')

    def seed_reporter(self, edition, role, designation, suffix, level, ward=None):
        email = f'{suffix}@newsportal.local'
        full_name = {
            ('en', 'district'): 'District Reporter',
            ('en', 'reporter'): 'Ward Reporter',
            ('ne', 'district'): 'जिल्ला संवाददाता',
            ('ne', 'reporter'): 'वडा संवाददाता',
        }[(edition, suffix)]
        user, created = User.objects.get_or_create(
            email=email, edition=edition,
            defaults={'username': User.objects.unique_username(f'{edition}_{suffix}'), 'full_name': full_name, 'role': role},
        )
        user.set_password(DEV_PASSWORD)
        user.is_active = True
        if ward is not None:
            user.ward = ward
        user.save(update_fields=['password', 'is_active', 'ward'])
        # `level` is what grants the editor approve/reject rights over ward
        # reporters' submissions (common/permissions.py::IsDistrictReporter) —
        # `designation` is only the label shown on their public profile. Set on
        # existing rows too, so re-running this upgrades a pre-`level` database.
        profile, _ = ReporterProfile.objects.get_or_create(user=user, defaults={'designation': designation, 'level': level})
        if profile.level != level:
            profile.level = level
            profile.save(update_fields=['level', 'updated_at'])
        self.stdout.write(f'  {edition} {suffix}: {user.email} ({"created" if created else "exists"})')
        return user

    def seed_categories(self, edition):
        rows = seed_categories(edition)
        self.stdout.write(f'  {edition} categories: {len(rows)}')
        return rows

    def seed_news(self, edition, author, categories):
        count = 0
        for row in SAMPLE_NEWS[edition]:
            News.objects.get_or_create(
                slug=row['slug'], edition=edition,
                defaults={
                    'author': author,
                    'category': categories[row['category_slug']],
                    'title': row['title'],
                    'body': row['body'],
                    'status': News.Status.PUBLISHED,
                    'scope_level': News.ScopeLevel.NATIONAL,
                    'published_at': timezone.now(),
                },
            )
            count += 1
        self.stdout.write(f'  {edition} articles: {count}')
