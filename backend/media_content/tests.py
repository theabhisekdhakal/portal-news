import shutil
import tempfile
from datetime import timedelta

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import Role, User
from .models import PhotoOfTheDay

# A valid 1x1 GIF — the smallest file Pillow accepts for an ImageField upload.
GIF = (
    b'GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00'
    b'\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;'
)
MEDIA_ROOT = tempfile.mkdtemp()
URL = '/api/v1/photo-of-the-day/'


@override_settings(MEDIA_ROOT=MEDIA_ROOT)
class PhotoOfTheDayTests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA_ROOT, ignore_errors=True)

    @classmethod
    def setUpTestData(cls):
        cls.superadmin = User.objects.create_user(
            email='admin@example.com', password='pw', role=Role.objects.create(name='superadmin'), edition=None,
        )
        cls.reader = User.objects.create_user(
            email='reader@example.com', password='pw', role=Role.objects.create(name='reader'), edition='ne',
        )

    def make_photo(self, hours_from_now=0, edition='ne', location='Pokhara'):
        return PhotoOfTheDay.objects.create(
            edition=edition,
            location=location,
            published_at=timezone.now() + timedelta(hours=hours_from_now),
            image=SimpleUploadedFile('p.gif', GIF, content_type='image/gif'),
        )

    def test_today_returns_latest_published_photo(self):
        self.make_photo(-48, location='Older')
        self.make_photo(-1, location='Newest')
        response = self.client.get(f'{URL}today/', {'edition': 'ne'})
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['location'], 'Newest')
        self.assertNotIn('caption', response.data)

    def test_scheduled_photos_stay_hidden_until_published(self):
        photo = self.make_photo(3)
        self.assertEqual(self.client.get(f'{URL}today/', {'edition': 'ne'}).status_code, 404)
        self.assertEqual(self.client.get(URL, {'edition': 'ne'}).data['count'], 0)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.post(f'{URL}{photo.id}/like/').status_code, 404)
        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.get(f'{URL}all/').data['count'], 1)

    def test_scoped_by_edition(self):
        self.make_photo(edition='en', location='English')
        self.assertEqual(self.client.get(f'{URL}today/', {'edition': 'ne'}).status_code, 404)
        self.assertEqual(self.client.get(f'{URL}today/', {'edition': 'en'}).data['location'], 'English')

    def test_edition_is_required(self):
        self.assertEqual(self.client.get(f'{URL}today/').status_code, 400)
        self.assertEqual(self.client.get(URL).status_code, 400)

    def test_only_superadmin_can_publish(self):
        payload = lambda: {  # noqa: E731 — a fresh upload per request
            'edition': 'ne', 'location': 'Phewa Lake',
            'image': SimpleUploadedFile('p.gif', GIF, content_type='image/gif'),
        }
        self.assertEqual(self.client.post(URL, payload(), format='multipart').status_code, 401)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.post(URL, payload(), format='multipart').status_code, 403)
        self.client.force_authenticate(self.superadmin)
        created = self.client.post(URL, payload(), format='multipart')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertIsNotNone(created.data['published_at'])

    def test_like_and_unlike(self):
        photo = self.make_photo()
        self.assertEqual(self.client.post(f'{URL}{photo.id}/like/').status_code, 401)

        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.post(f'{URL}{photo.id}/like/').data, {'liked': True, 'like_count': 1})
        # Liking twice is still one like.
        self.assertEqual(self.client.post(f'{URL}{photo.id}/like/').data['like_count'], 1)
        today = self.client.get(f'{URL}today/', {'edition': 'ne'}).data
        self.assertEqual((today['liked'], today['like_count']), (True, 1))

        self.assertEqual(self.client.delete(f'{URL}{photo.id}/like/').data, {'liked': False, 'like_count': 0})

    def test_comments(self):
        photo = self.make_photo()
        url = f'{URL}{photo.id}/comments/'
        self.assertEqual(self.client.post(url, {'body': 'Wow'}, format='json').status_code, 401)

        self.client.force_authenticate(self.reader)
        created = self.client.post(url, {'body': 'Wow'}, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(self.client.post(url, {'body': ''}, format='json').status_code, 400)

        self.client.force_authenticate(None)
        comments = self.client.get(url).data
        self.assertEqual([c['body'] for c in comments], ['Wow'])
        self.assertEqual(self.client.get(f'{URL}today/', {'edition': 'ne'}).data['comment_count'], 1)
