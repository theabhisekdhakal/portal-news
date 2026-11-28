import datetime

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import Role, User
from .models import Advertisement

# A valid 1x1 GIF — the smallest file Pillow accepts for an ImageField upload.
PIXEL = (
    b'GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00,'
    b'\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;'
)


@override_settings(STORAGES={
    'default': {'BACKEND': 'django.core.files.storage.InMemoryStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
})
class AdManagementTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        role = Role.objects.create(name='superadmin')
        cls.superadmin = User.objects.create_user(email='admin@example.com', password='pw', role=role, edition=None)

    def _payload(self, **overrides):
        today = timezone.localdate()  # the same clock ads/views.py filters the date window with
        payload = {
            'advertiser': 'Acme', 'slot': 'home_top', 'edition': 'en', 'link_url': 'https://example.com',
            # Must be explicit: in a multipart body DRF reads an omitted
            # BooleanField as an unticked checkbox (False), not the model default.
            'is_active': 'true',
            'image': SimpleUploadedFile('ad.gif', PIXEL, content_type='image/gif'),
            'start_date': today.isoformat(), 'end_date': (today + datetime.timedelta(days=7)).isoformat(),
        }
        payload.update(overrides)
        return payload

    def test_only_superadmin_can_write(self):
        self.assertEqual(self.client.post('/api/v1/ads/', self._payload(), format='multipart').status_code, 401)
        self.client.force_authenticate(self.superadmin)
        created = self.client.post('/api/v1/ads/', self._payload(), format='multipart')
        self.assertEqual(created.status_code, 201, created.data)

    def test_paused_ads_leave_the_public_list_but_stay_manageable(self):
        self.client.force_authenticate(self.superadmin)
        ad_id = self.client.post('/api/v1/ads/', self._payload(), format='multipart').data['id']
        self.assertEqual(self.client.get('/api/v1/ads/?edition=en&slot=home_top').data['count'], 1)

        paused = self.client.patch(f'/api/v1/ads/{ad_id}/', {'is_active': False}, format='json')
        self.assertEqual(paused.status_code, 200, paused.data)
        self.assertEqual(self.client.get('/api/v1/ads/?edition=en&slot=home_top').data['count'], 0)
        self.assertEqual(self.client.get('/api/v1/ads/all/').data['count'], 1)

        self.assertEqual(self.client.delete(f'/api/v1/ads/{ad_id}/').status_code, 204)
        self.assertFalse(Advertisement.objects.exists())

    def test_click_is_public_and_all_is_not(self):
        self.client.force_authenticate(self.superadmin)
        ad_id = self.client.post('/api/v1/ads/', self._payload(), format='multipart').data['id']
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post(f'/api/v1/ads/{ad_id}/click/').data, {'clicks': 1})
        self.assertEqual(self.client.get('/api/v1/ads/all/').status_code, 401)

    def test_display_size_is_optional_but_paired(self):
        self.client.force_authenticate(self.superadmin)
        # The frontend sends blank width/height as '' in the multipart body.
        blank = self.client.post('/api/v1/ads/', self._payload(width='', height=''), format='multipart')
        self.assertEqual(blank.status_code, 201, blank.data)
        self.assertEqual((blank.data['width'], blank.data['height']), (None, None))

        sized = self.client.post('/api/v1/ads/', self._payload(width='728', height='90'), format='multipart')
        self.assertEqual(sized.status_code, 201, sized.data)
        self.assertEqual((sized.data['width'], sized.data['height']), (728, 90))

        self.assertEqual(self.client.post('/api/v1/ads/', self._payload(width='728'), format='multipart').status_code, 400)
        self.assertEqual(self.client.post('/api/v1/ads/', self._payload(width='10', height='10'), format='multipart').status_code, 400)


@override_settings(STORAGES={
    'default': {'BACKEND': 'django.core.files.storage.InMemoryStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
})
class AdDisplayStatusTests(APITestCase):
    """`display_status` on the admin list must match what the public site shows."""

    @classmethod
    def setUpTestData(cls):
        role = Role.objects.create(name='superadmin')
        cls.superadmin = User.objects.create_user(email='admin@example.com', password='pw', role=role, edition=None)
        today = timezone.localdate()
        day = datetime.timedelta(days=1)
        windows = {
            'scheduled': (True, today + day, today + 5 * day),
            'running': (True, today - day, today + day),
            'running_last_day': (True, today - day, today),
            'ended': (True, today - 5 * day, today - day),
            'paused': (False, today - day, today + day),
            'paused_and_ended': (False, today - 5 * day, today - day),
        }
        cls.ads = {
            name: Advertisement.objects.create(
                advertiser=name, slot='home_top', edition='en', link_url='https://example.com',
                image=SimpleUploadedFile(f'{name}.gif', PIXEL, content_type='image/gif'),
                is_active=active, start_date=start, end_date=end,
            )
            for name, (active, start, end) in windows.items()
        }

    def _statuses(self):
        self.client.force_authenticate(self.superadmin)
        return {ad['advertiser']: ad['display_status'] for ad in self.client.get('/api/v1/ads/all/?page_size=100').data['results']}

    def test_scheduled(self):
        self.assertEqual(self._statuses()['scheduled'], 'scheduled')

    def test_running_including_its_last_day(self):
        statuses = self._statuses()
        self.assertEqual(statuses['running'], 'running')
        self.assertEqual(statuses['running_last_day'], 'running')

    def test_ended(self):
        self.assertEqual(self._statuses()['ended'], 'ended')

    def test_paused(self):
        self.assertEqual(self._statuses()['paused'], 'paused')

    def test_ended_wins_over_paused(self):
        self.assertEqual(self._statuses()['paused_and_ended'], 'ended')

    def test_public_list_is_exactly_the_running_ads(self):
        public = self.client.get('/api/v1/ads/?edition=en&slot=home_top&page_size=100').data['results']
        running = {name for name, status in self._statuses().items() if status == 'running'}
        self.assertEqual({ad['advertiser'] for ad in public}, running)

    def test_pausing_a_running_ad_updates_its_status(self):
        self.client.force_authenticate(self.superadmin)
        response = self.client.patch(f"/api/v1/ads/{self.ads['running'].pk}/", {'is_active': False}, format='json')
        self.assertEqual(response.data['display_status'], 'paused')
