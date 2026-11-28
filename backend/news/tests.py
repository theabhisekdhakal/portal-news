import shutil
import tempfile
from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APITestCase

from accounts.models import ReporterProfile, Role, User
from locations.models import District, Municipality, Province, Ward
from .models import Category, Comment, News


def make_ward(district_name, code):
    province, _ = Province.objects.get_or_create(code='P1', defaults={'name': 'Bagmati'})
    district = District.objects.create(province=province, name=district_name, code=code)
    municipality = Municipality.objects.create(district=district, name=f'{district_name} Metro', code=f'{code}01')
    return Ward.objects.create(municipality=municipality, ward_number=1)


def make_user(email, role, edition='en', level=None, ward=None, **extra):
    role_obj, _ = Role.objects.get_or_create(name=role)
    user = User.objects.create_user(email=email, password='pw', role=role_obj, edition=edition, ward=ward, **extra)
    if level:
        ReporterProfile.objects.create(user=user, level=level)
    return user


class NewsWorkflowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.kathmandu = make_ward('Kathmandu', '306')
        cls.kaski = make_ward('Kaski', '405')
        cls.category = Category.objects.create(name='Politics', slug='politics', edition='en')
        cls.ne_category = Category.objects.create(name='राजनीति', slug='rajniti', edition='ne')
        cls.ward_reporter = make_user('ward@example.com', 'reporter', level='ward', ward=cls.kathmandu)
        cls.editor = make_user('editor@example.com', 'reporter', level='district', ward=cls.kathmandu)
        cls.other_editor = make_user('kaski@example.com', 'reporter', level='district', ward=cls.kaski)
        cls.reader = make_user('reader@example.com', 'reader')
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)

    def _payload(self, **overrides):
        payload = {
            'title': 'Budget Bill Passed', 'title_np': '', 'body': 'Body text.', 'body_np': '',
            'category': self.category.id, 'scope_level': 'national', 'status': 'draft',
        }
        payload.update(overrides)
        return payload

    def _create(self, user, **overrides):
        self.client.force_authenticate(user)
        return self.client.post('/api/v1/news/', self._payload(**overrides), format='json')

    def test_create_generates_slug_and_uses_the_reporters_edition(self):
        response = self._create(self.ward_reporter, edition='ne')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data['slug'], 'budget-bill-passed')
        self.assertEqual(response.data['edition'], 'en')  # the payload's edition is ignored for a reporter
        self.assertEqual(response.data['author']['id'], self.ward_reporter.id)

        second = self._create(self.ward_reporter)
        self.assertEqual(second.data['slug'], 'budget-bill-passed-2')

    def test_devanagari_title_gets_a_fallback_slug(self):
        response = self._create(self.superadmin, edition='ne', title='संसदबाट बजेट पारित', category=self.ne_category.id)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(response.data['slug'].startswith('news-'))
        self.assertEqual(response.data['edition'], 'ne')

    def test_create_validation(self):
        self.assertEqual(self._create(self.reader).status_code, 403)
        self.assertIn('ward', self._create(self.ward_reporter, scope_level='ward').data)
        self.assertIn('category', self._create(self.ward_reporter, category=self.ne_category.id).data)
        self.assertIn('edition', self._create(self.superadmin).data)

    def test_mine_lists_own_articles_in_every_status(self):
        self._create(self.ward_reporter)
        self._create(self.editor, title='Editor Story')
        self.client.force_authenticate(self.ward_reporter)
        response = self.client.get('/api/v1/news/mine/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([a['status'] for a in response.data['results']], ['draft'])
        self.assertEqual(response.data['results'][0]['title'], 'Budget Bill Passed')

        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.get('/api/v1/news/mine/').status_code, 403)

    def test_all_is_superadmin_only(self):
        self._create(self.ward_reporter)
        self.assertEqual(self.client.get('/api/v1/news/all/').status_code, 403)
        self.client.force_authenticate(self.superadmin)
        response = self.client.get('/api/v1/news/all/')
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(self.client.get('/api/v1/news/all/?status=published').data['count'], 0)

    def test_review_flow(self):
        slug = self._create(self.ward_reporter, scope_level='ward', ward=self.kathmandu.id).data['slug']
        response = self.client.patch(f'/api/v1/news/{slug}/?edition=en', {'status': 'pending_review'}, format='json')
        self.assertEqual(response.status_code, 200, response.data)

        # Not in another district's queue, and a ward reporter has no queue at all.
        self.client.force_authenticate(self.other_editor)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 0)
        self.assertEqual(self.client.post(f'/api/v1/news/{slug}/review/', {'decision': 'approved'}, format='json').status_code, 404)
        self.client.force_authenticate(self.ward_reporter)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').status_code, 403)

        self.client.force_authenticate(self.editor)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 1)
        rejected = self.client.post(f'/api/v1/news/{slug}/review/', {'decision': 'rejected', 'note': 'Needs a source.'}, format='json')
        self.assertEqual(rejected.status_code, 200, rejected.data)
        self.assertEqual(rejected.data['status'], 'rejected')
        self.assertEqual(rejected.data['review_note'], 'Needs a source.')
        self.assertEqual(rejected.data['reviewed_by']['id'], self.editor.id)

        # Already decided — no longer reviewable until resubmitted.
        self.assertEqual(self.client.post(f'/api/v1/news/{slug}/review/', {'decision': 'approved'}, format='json').status_code, 404)

        News.objects.filter(slug=slug).update(status=News.Status.PENDING_REVIEW)
        approved = self.client.post(f'/api/v1/news/{slug}/review/', {'decision': 'approved'}, format='json')
        self.assertEqual(approved.data['status'], 'published')
        self.assertIsNotNone(approved.data['published_at'])

    def test_ward_reporter_cannot_publish_without_review(self):
        for status in ('published', 'rejected', 'archived'):
            response = self._create(self.ward_reporter, status=status)
            self.assertEqual(response.status_code, 400, status)
            self.assertIn('status', response.data)

        slug = self._create(self.ward_reporter, status='pending_review').data['slug']
        self.assertEqual(self.client.patch(f'/api/v1/news/{slug}/?edition=en', {'status': 'published'}, format='json').status_code, 400)
        self.assertEqual(News.objects.get(slug=slug).status, News.Status.PENDING_REVIEW)

        # Once approved, the ward reporter's later edits go back to review.
        self.client.force_authenticate(self.editor)
        self.client.post(f'/api/v1/news/{slug}/review/', {'decision': 'approved'}, format='json')
        self.client.force_authenticate(self.ward_reporter)
        edited = self.client.patch(f'/api/v1/news/{slug}/?edition=en', {'body': 'Changed.'}, format='json')
        self.assertEqual(edited.data['status'], 'pending_review')

        # Only a superadmin publishes directly.
        self.assertEqual(self._create(self.superadmin, title='Admin Live', status='published', edition='en').status_code, 201)

    def test_district_reporter_submits_to_the_superadmin_only(self):
        for status in ('published', 'rejected', 'archived'):
            response = self._create(self.editor, title=f'Editor {status}', status=status)
            self.assertEqual(response.status_code, 400, status)
            self.assertIn('status', response.data)

        slug = self._create(self.editor, title='Editor Story', status='pending_review').data['slug']
        # Not in their own queue, nor a fellow district reporter's.
        for reviewer in (self.editor, self.other_editor):
            self.client.force_authenticate(reviewer)
            self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 0)
            self.assertEqual(
                self.client.post(f'/api/v1/news/{slug}/review/', {'decision': 'approved'}, format='json').status_code, 404,
            )

        self.client.force_authenticate(self.superadmin)
        self.assertEqual([a['slug'] for a in self.client.get('/api/v1/news/review-queue/').data['results']], [slug])
        approved = self.client.post(f'/api/v1/news/{slug}/review/?edition=en', {'decision': 'approved'}, format='json')
        self.assertEqual(approved.data['status'], 'published')

        # Once approved, their later edits go back to the superadmin's review.
        self.client.force_authenticate(self.editor)
        edited = self.client.patch(f'/api/v1/news/{slug}/?edition=en', {'body': 'Changed.'}, format='json')
        self.assertEqual(edited.data['status'], 'pending_review')

    def test_district_reporter_publishes_an_emergency_straight_away(self):
        response = self._create(self.editor, title='Flood Warning', status='published', is_emergency=True)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data['status'], 'published')

    def test_national_and_international_reporters_go_to_superadmin_review(self):
        national = make_user('national@example.com', 'reporter', level='national')
        international = make_user('intl@example.com', 'reporter', level='international')
        slugs = []
        for i, author in enumerate((national, international)):
            scope = 'national' if author is national else 'international'
            self.assertEqual(self._create(author, title=f'Live {i}', status='published', scope_level=scope).status_code, 400)
            slugs.append(self._create(author, title=f'Story {i}', status='pending_review', scope_level=scope).data['slug'])

        # Not in any reporter's queue — not even the other's, nor the district reporters'.
        for reviewer in (self.editor, self.other_editor, national):
            self.client.force_authenticate(reviewer)
            self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 0)

        # An international reporter only writes — no queue, no approve/reject.
        self.client.force_authenticate(international)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').status_code, 403)
        denied = self.client.post(f'/api/v1/news/{slugs[0]}/review/?edition=en', {'decision': 'approved'}, format='json')
        self.assertEqual(denied.status_code, 403)

        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 2)
        for slug in slugs:
            approved = self.client.post(f'/api/v1/news/{slug}/review/?edition=en', {'decision': 'approved'}, format='json')
            self.assertEqual(approved.data['status'], 'published')

        # Approved, they lead every reader's home feed and their category page.
        self.client.force_authenticate(None)
        home = self.client.get('/api/v1/news/?edition=en').data
        self.assertEqual(sorted(a['slug'] for a in home['results']), sorted(slugs))
        by_category = self.client.get(f'/api/v1/news/?edition=en&category={self.category.id}&ward={self.kaski.id}').data
        self.assertEqual(by_category['count'], 2)

    def test_superadmin_reviews_ward_reporter_submissions(self):
        slug = self._create(self.ward_reporter, status='pending_review').data['slug']
        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 1)
        approved = self.client.post(f'/api/v1/news/{slug}/review/?edition=en', {'decision': 'approved'}, format='json')
        self.assertEqual(approved.data['status'], 'published')

    def test_ward_reporter_submission_goes_only_to_their_own_district(self):
        # Tagged national (no ward) and with another district's ward — both
        # still route to the Kathmandu ward reporter's own district only.
        national = self._create(self.ward_reporter, title='National Story', status='pending_review').data['slug']
        elsewhere = self._create(
            self.ward_reporter, title='Kaski Story', status='pending_review', scope_level='ward', ward=self.kaski.id,
        ).data['slug']

        self.client.force_authenticate(self.other_editor)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 0)
        for slug in (national, elsewhere):
            self.assertEqual(self.client.post(f'/api/v1/news/{slug}/review/', {'decision': 'approved'}, format='json').status_code, 404)

        self.client.force_authenticate(self.editor)
        queue = self.client.get('/api/v1/news/review-queue/').data
        self.assertEqual(sorted(a['slug'] for a in queue['results']), sorted([national, elsewhere]))

    def test_ward_reporter_without_a_ward_skips_district_queues(self):
        unplaced = make_user('unplaced@example.com', 'reporter', level='ward')
        self._create(unplaced, status='pending_review')
        for reviewer in (self.editor, self.other_editor):
            self.client.force_authenticate(reviewer)
            self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 0)
        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 1)

    def test_ward_reporter_without_a_ward_routes_by_the_articles_ward(self):
        unplaced = make_user('unplaced@example.com', 'reporter', level='ward')
        slug = self._create(
            unplaced, status='pending_review', scope_level='ward', ward=self.kathmandu.id,
        ).data['slug']

        self.client.force_authenticate(self.other_editor)
        self.assertEqual(self.client.get('/api/v1/news/review-queue/').data['count'], 0)
        # Both Kathmandu's district reporter and the superadmin can read and publish it.
        for reviewer in (self.editor, self.superadmin):
            self.client.force_authenticate(reviewer)
            queue = self.client.get('/api/v1/news/review-queue/').data
            self.assertEqual([a['slug'] for a in queue['results']], [slug])
            self.assertEqual(self.client.get(f'/api/v1/news/{slug}/?edition=en').status_code, 200)
        approved = self.client.post(f'/api/v1/news/{slug}/review/?edition=en', {'decision': 'approved'}, format='json')
        self.assertEqual(approved.data['status'], 'published')

    def test_parent_category_filter_includes_its_children(self):
        child = Category.objects.create(name='Op-ed', slug='op-ed', edition='en', parent=self.category)
        self._create(self.superadmin, title='Opinion Piece', status='published', category=child.id, edition='en')
        self.client.force_authenticate(None)
        by_parent = self.client.get(f'/api/v1/news/?edition=en&category={self.category.id}')
        self.assertEqual([a['title'] for a in by_parent.data['results']], ['Opinion Piece'])

    def test_public_feed_only_shows_published(self):
        self._create(self.ward_reporter)
        self._create(self.superadmin, title='Live Story', status='published', edition='en')
        self.client.force_authenticate(None)
        response = self.client.get('/api/v1/news/?edition=en')
        self.assertEqual([a['title'] for a in response.data['results']], ['Live Story'])
        self.assertEqual(self.client.get('/api/v1/news/').status_code, 400)


class BreakingNewsTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.kathmandu = make_ward('Kathmandu', '306')
        cls.category = Category.objects.create(name='Politics', slug='politics', edition='en')
        cls.ward_reporter = make_user('ward@example.com', 'reporter', level='ward', ward=cls.kathmandu)
        cls.editor = make_user('editor@example.com', 'reporter', level='district', ward=cls.kathmandu)
        cls.other_editor = make_user('kaski@example.com', 'reporter', level='district', ward=make_ward('Kaski', '405'))
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None)

    def _breaking(self, title, reporter=None, **overrides):
        self.client.force_authenticate(reporter or self.ward_reporter)
        payload = {
            'title': title, 'body': '', 'category': self.category.id, 'scope_level': 'national',
            'status': 'published', 'is_breaking': True,
        }
        payload.update(overrides)
        response = self.client.post('/api/v1/news/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        return response.data

    def _add_details(self, slug, body):
        """The ward reporter writes the details and their district reporter approves them."""
        self.client.force_authenticate(self.ward_reporter)
        self.client.patch(f'/api/v1/news/{slug}/?edition=en', {'body': body}, format='json')
        self.client.force_authenticate(self.editor)
        self.client.post(f'/api/v1/news/{slug}/review/?edition=en', {'decision': 'approved'})

    def _bar(self):
        self.client.force_authenticate(None)
        return [a['title'] for a in self.client.get('/api/v1/news/breaking/?edition=en').data]

    def _feed(self):
        self.client.force_authenticate(None)
        return [a['title'] for a in self.client.get('/api/v1/news/?edition=en').data['results']]

    def test_headline_only_needs_the_breaking_flag(self):
        self.client.force_authenticate(self.ward_reporter)
        response = self.client.post('/api/v1/news/', {
            'title': 'No Body', 'body': '', 'category': self.category.id, 'scope_level': 'national', 'status': 'published',
        }, format='json')
        self.assertIn('body', response.data)
        self.assertIsNotNone(self._breaking('Quake hits')['breaking_at'])

    def test_bar_keeps_the_newest_three_and_the_fourth_pushes_the_first_off(self):
        first = self._breaking('First')
        self._breaking('Second')
        self._breaking('Third')
        self.assertEqual(self._bar(), ['Third', 'Second', 'First'])
        self.assertEqual(self._feed(), [])  # on the bar, so not repeated in the feed

        self._breaking('Fourth')
        self.assertEqual(self._bar(), ['Fourth', 'Third', 'Second'])
        # Off the bar, but headline-only: hidden until its details are written.
        self.assertEqual(self._feed(), [])

        self._add_details(first['slug'], 'Full details.')
        self.assertEqual(self._feed(), ['First'])
        self.assertEqual(self._bar(), ['Fourth', 'Third', 'Second'])  # adding details doesn't re-stamp it

    def test_blog_posts_never_go_on_the_bar(self):
        blog = Category.objects.create(name='Blog', slug='blog', edition='en')
        # Asked for as breaking (e.g. by a ward reporter): published straight
        # into the blog as an emergency post instead, never flagged breaking.
        post = self._breaking('My Blog Post', body='Thoughts.', category=blog.id)
        self.assertEqual(post['status'], 'published')
        self.assertFalse(post['is_breaking'])
        self.assertIsNone(post['breaking_at'])
        self.assertTrue(post['is_emergency'])
        self.assertEqual(self._bar(), [])
        # Stays in the blog feed — what the homepage's Blog sidebar reads.
        self.client.force_authenticate(None)
        by_category = self.client.get(f'/api/v1/news/?edition=en&category={blog.id}').data
        self.assertEqual([a['slug'] for a in by_category['results']], [post['slug']])

    def test_breaking_needs_an_edition(self):
        self.assertEqual(self.client.get('/api/v1/news/breaking/').status_code, 400)

    def test_followed_lists_headline_only_stories_until_their_details_are_out(self):
        quake = self._breaking('Quake hits')
        self.client.force_authenticate(None)
        url = f"/api/v1/news/followed/?edition=en&slugs={quake['slug']},no-such-story"
        [story] = self.client.get(url).data
        self.assertEqual((story['slug'], story['excerpt']), (quake['slug'], ''))

        self._add_details(quake['slug'], 'Full details.')
        self.client.force_authenticate(None)
        [story] = self.client.get(url).data
        self.assertEqual(story['excerpt'], 'Full details.')
        self.assertEqual(News.objects.get(slug=quake['slug']).views, 0)  # looking it up isn't a visit

    def test_a_reporters_breaking_details_wait_for_review(self):
        quake = self._breaking('Quake hits')
        url = f"/api/v1/news/{quake['slug']}/?edition=en"
        response = self.client.patch(url, {'body': 'Full details.'}, format='json')
        self.assertEqual(response.data['details_status'], 'pending_review')
        self.assertEqual(response.data['body'], '')  # the headline stays live, details held back
        self.assertEqual(self._bar(), ['Quake hits'])
        self.client.force_authenticate(None)
        self.assertNotIn('details_body', self.client.get(url).data)  # readers never see them

        self.client.force_authenticate(self.editor)  # the ward reporter's own district reporter
        queue = self.client.get('/api/v1/news/review-queue/').data['results']
        self.assertEqual([a['slug'] for a in queue], [quake['slug']])
        self.client.post(f"/api/v1/news/{quake['slug']}/review/?edition=en", {'decision': 'rejected', 'note': 'Cite a source.'})
        article = News.objects.get(slug=quake['slug'])
        self.assertEqual((article.status, article.details_status, article.body), ('published', 'rejected', ''))

        self.client.force_authenticate(self.ward_reporter)
        self.client.patch(url, {'body': 'Full details, per police.'}, format='json')
        self.client.force_authenticate(self.editor)
        self.client.post(f"/api/v1/news/{quake['slug']}/review/?edition=en", {'decision': 'approved'})
        article.refresh_from_db()
        self.assertEqual((article.body, article.details_status, article.details_body), ('Full details, per police.', '', ''))
        self.assertEqual(self._bar(), [])  # approved details take it off the bar
        self.assertFalse(article.is_breaking)

    def test_a_district_reporters_breaking_details_go_to_the_superadmin(self):
        quake = self._breaking('Quake hits', reporter=self.editor)
        self.client.patch(f"/api/v1/news/{quake['slug']}/?edition=en", {'body': 'Details.'}, format='json')
        for reviewer, expected in ((self.other_editor, []), (self.editor, []), (self.superadmin, [quake['slug']])):
            self.client.force_authenticate(reviewer)
            queue = self.client.get('/api/v1/news/review-queue/').data['results']
            self.assertEqual([a['slug'] for a in queue], expected)

    def test_superadmin_breaking_details_publish_directly(self):
        quake = self._breaking('Quake hits', reporter=self.superadmin, edition='en')
        response = self.client.patch(f"/api/v1/news/{quake['slug']}/?edition=en", {'body': 'Details.'}, format='json')
        self.assertEqual((response.data['body'], response.data['details_status']), ('Details.', ''))
        self.assertFalse(response.data['is_breaking'])  # its details are out, so it leaves the bar

    def test_a_headline_only_story_can_come_off_the_bar(self):
        quake = self._breaking('Quake hits', reporter=self.superadmin, edition='en')
        response = self.client.patch(f"/api/v1/news/{quake['slug']}/?edition=en", {'is_breaking': False}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self._bar(), [])

    def test_followed_needs_an_edition(self):
        self.assertEqual(self.client.get('/api/v1/news/followed/?slugs=x').status_code, 400)


# Covers uploaded here land in a throwaway MEDIA_ROOT, not the real one.
TEST_MEDIA_ROOT = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=TEST_MEDIA_ROOT)
class BannerNewsTests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEST_MEDIA_ROOT, ignore_errors=True)

    @classmethod
    def setUpTestData(cls):
        cls.kathmandu = make_ward('Kathmandu', '306')
        cls.politics = Category.objects.create(name='Politics', slug='politics', edition='en')
        cls.sports = Category.objects.create(name='Sports', slug='sports', edition='en')
        cls.ward_reporter = make_user('ward@example.com', 'reporter', level='ward', ward=cls.kathmandu)
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)

    def _cover(self):
        buffer = BytesIO()
        Image.new('RGB', (2, 2)).save(buffer, format='PNG')
        return SimpleUploadedFile('cover.png', buffer.getvalue(), content_type='image/png')

    def _post(self, user, title, with_cover=True, **overrides):
        self.client.force_authenticate(user)
        payload = {
            'title': title, 'body': 'Body text.', 'category': self.politics.id, 'scope_level': 'national',
            'status': 'published', 'edition': 'en', 'is_banner': True,
        }
        if with_cover:
            payload['cover_image'] = self._cover()
        payload.update(overrides)
        return self.client.post('/api/v1/news/', payload, format='multipart')

    def _banner(self):
        self.client.force_authenticate(None)
        return [a['title'] for a in self.client.get('/api/v1/news/banner/?edition=en').data]

    def _feed(self, **params):
        self.client.force_authenticate(None)
        query = '&'.join(f'{k}={v}' for k, v in {'edition': 'en', **params}.items())
        return [a['title'] for a in self.client.get(f'/api/v1/news/?{query}').data['results']]

    def test_banner_keeps_the_newest_three_from_any_category(self):
        for title, category in [('First', self.politics), ('Second', self.sports), ('Third', self.politics)]:
            self.assertEqual(self._post(self.superadmin, title, category=category.id).status_code, 201)
        self._post(self.superadmin, 'Regular', is_banner=False)
        self.assertEqual(self._banner(), ['Third', 'Second', 'First'])
        self.assertEqual(self._feed(), ['Regular'])  # on the banner, so not repeated in its category

        self._post(self.superadmin, 'Fourth', category=self.sports.id)
        self.assertEqual(self._banner(), ['Fourth', 'Third', 'Second'])
        self.assertEqual(self._feed(category=self.politics.id), ['Regular', 'First'])

    def test_banner_needs_a_cover_and_cannot_also_be_breaking(self):
        self.assertIn('cover_image', self._post(self.superadmin, 'No Photo', with_cover=False).data)
        self.assertIn('is_banner', self._post(self.superadmin, 'Both', is_breaking=True).data)

    def test_a_reporters_banner_story_joins_the_banner_once_approved(self):
        created = self._post(self.ward_reporter, 'Local Story', status='pending_review')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertIsNone(created.data['banner_at'])
        self.assertEqual(self._banner(), [])

        self.client.force_authenticate(self.superadmin)
        reviewed = self.client.post(f"/api/v1/news/{created.data['slug']}/review/?edition=en", {'decision': 'approved'})
        self.assertIsNotNone(reviewed.data['banner_at'])
        self.assertEqual(self._banner(), ['Local Story'])

    def test_taking_it_off_the_banner_returns_it_to_its_category(self):
        slug = self._post(self.superadmin, 'Big Story').data['slug']
        self.client.force_authenticate(self.superadmin)
        response = self.client.patch(f'/api/v1/news/{slug}/?edition=en', {'is_banner': False}, format='json')
        self.assertIsNone(response.data['banner_at'])
        self.assertEqual(self._banner(), [])
        self.assertEqual(self._feed(category=self.politics.id), ['Big Story'])

    def test_banner_needs_an_edition(self):
        self.assertEqual(self.client.get('/api/v1/news/banner/').status_code, 400)


class CommentModerationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)
        cls.reader = make_user('reader@example.com', 'reader')
        category = Category.objects.create(name='Politics', slug='politics', edition='en')
        cls.article = News.objects.create(
            author=cls.superadmin, category=category, title='Story', slug='story', body='Body',
            status=News.Status.PUBLISHED, published_at=timezone.now(),
        )

    def test_comment_is_hidden_until_approved(self):
        self.client.force_authenticate(self.reader)
        created = self.client.post('/api/v1/news/story/comments/?edition=en', {'body': 'Nice.'}, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(created.data['status'], 'pending')
        self.assertEqual(self.client.get('/api/v1/news/story/comments/?edition=en').data['count'], 0)
        self.assertEqual(self.client.get('/api/v1/comments/').status_code, 403)

        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.get('/api/v1/comments/?status=pending').data['count'], 1)
        moderated = self.client.patch(f'/api/v1/comments/{created.data["id"]}/', {'status': 'approved', 'body': 'edited'}, format='json')
        self.assertEqual(moderated.data['status'], 'approved')
        self.assertEqual(Comment.objects.get().body, 'Nice.')  # body is read-only for a moderator
        self.assertEqual(self.client.get('/api/v1/news/story/comments/?edition=en').data['count'], 1)


class EmergencyNewsTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.kathmandu = make_ward('Kathmandu', '306')
        cls.category = Category.objects.create(name='Politics', slug='politics', edition='en')
        cls.ward_reporter = make_user('ward@example.com', 'reporter', level='ward', ward=cls.kathmandu)

    def _post(self, **overrides):
        self.client.force_authenticate(self.ward_reporter)
        payload = {
            'title': 'Flood Warning', 'body': 'Evacuate low areas.', 'category': self.category.id,
            'scope_level': 'national', 'status': 'published', 'is_emergency': True,
        }
        payload.update(overrides)
        return self.client.post('/api/v1/news/', payload, format='json')

    def test_emergency_skips_review_into_its_category_not_the_breaking_bar(self):
        response = self._post()
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data['status'], 'published')
        self.assertTrue(response.data['is_emergency'])
        self.assertFalse(response.data['is_breaking'])
        self.assertIsNone(response.data['breaking_at'])

        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/v1/news/breaking/?edition=en').data, [])
        by_category = self.client.get(f'/api/v1/news/?edition=en&category={self.category.id}').data
        self.assertEqual([a['title'] for a in by_category['results']], ['Flood Warning'])

    def test_emergency_still_needs_a_body(self):
        self.assertIn('body', self._post(body='').data)

    def test_without_the_flag_a_ward_reporter_still_cannot_publish(self):
        self.assertEqual(self._post(is_emergency=False).status_code, 400)

    def test_superadmin_takes_a_story_off_the_breaking_bar(self):
        slug = self._post(is_emergency=False, is_breaking=True).data['slug']
        superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)
        self.client.force_authenticate(superadmin)
        # The ward reporter's details wait on review; approved, it can leave the bar.
        self.client.post(f'/api/v1/news/{slug}/review/?edition=en', {'decision': 'approved'})
        response = self.client.patch(f'/api/v1/news/{slug}/?edition=en', {'is_breaking': False}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['status'], 'published')

        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/v1/news/breaking/?edition=en').data, [])
        by_category = self.client.get(f'/api/v1/news/?edition=en&category={self.category.id}').data
        self.assertEqual([a['slug'] for a in by_category['results']], [slug])


@override_settings(MEDIA_ROOT=TEST_MEDIA_ROOT)
class NewsImageTests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEST_MEDIA_ROOT, ignore_errors=True)

    @classmethod
    def setUpTestData(cls):
        cls.category = Category.objects.create(name='Politics', slug='politics', edition='en')
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)

    def _photo(self, name):
        buffer = BytesIO()
        Image.new('RGB', (2, 2)).save(buffer, format='PNG')
        return SimpleUploadedFile(name, buffer.getvalue(), content_type='image/png')

    def _create(self, captions):
        self.client.force_authenticate(self.superadmin)
        return self.client.post('/api/v1/news/', {
            'title': 'Flood', 'body': 'Body text.', 'category': self.category.id, 'scope_level': 'national',
            'status': 'published', 'edition': 'en',
            'images': [self._photo(f'p{i}.png') for i in range(len(captions))], 'image_captions': captions,
        }, format='multipart')

    def _patch(self, slug, data):
        return self.client.patch(f'/api/v1/news/{slug}/?edition=en', data, format='multipart')

    def test_create_saves_photos_in_order_with_captions(self):
        response = self._create(['River', 'Bridge'])
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual([p['caption'] for p in response.data['images']], ['River', 'Bridge'])
        self.assertEqual([p['order'] for p in response.data['images']], [0, 1])

    def test_keep_images_reorders_recaptions_and_deletes(self):
        created = self._create(['A', 'B', 'C']).data
        a, b, c = (p['id'] for p in created['images'])
        response = self._patch(created['slug'], {
            'keep_images': f'{c},{a}', 'keep_image_captions': ['C2', 'A2'],
            'images': [self._photo('d.png')], 'image_captions': ['D'],
        })
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual([p['caption'] for p in response.data['images']], ['C2', 'A2', 'D'])
        self.assertNotIn(b, [p['id'] for p in response.data['images']])

    def test_leaving_keep_images_out_keeps_them_and_blank_deletes_all(self):
        created = self._create(['A']).data
        kept = self._patch(created['slug'], {'title': 'Flood update'})
        self.assertEqual(len(kept.data['images']), 1)
        cleared = self._patch(created['slug'], {'keep_images': ''})
        self.assertEqual(cleared.data['images'], [])

    def test_photo_limit(self):
        response = self._create([''] * 21)
        self.assertEqual(response.status_code, 400)
        self.assertIn('images', response.data)
