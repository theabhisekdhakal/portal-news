import io
import os
import tempfile
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from .models import Role, User


def make_user(email, role, edition='en', **extra):
    role_obj, _ = Role.objects.get_or_create(name=role)
    return User.objects.create_user(email=email, password='pw', role=role_obj, edition=edition, **extra)


class AdminUserTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)
        cls.reader = make_user('reader@example.com', 'reader')

    def test_directory_is_superadmin_only(self):
        self.assertEqual(self.client.get('/api/v1/accounts/users/').status_code, 401)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.get('/api/v1/accounts/users/').status_code, 403)
        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.get('/api/v1/accounts/users/').data['count'], 2)

    def test_promote_to_district_reporter_and_deactivate(self):
        self.client.force_authenticate(self.superadmin)
        url = f'/api/v1/accounts/users/{self.reader.id}/'

        promoted = self.client.patch(url, {'role': 'reporter', 'reporter_level': 'district'}, format='json')
        self.assertEqual(promoted.status_code, 200, promoted.data)
        self.assertEqual(promoted.data['role']['name'], 'reporter')
        self.assertEqual(promoted.data['reporter_profile']['level'], 'district')

        deactivated = self.client.patch(url, {'is_active': False}, format='json')
        self.assertFalse(deactivated.data['is_active'])

    def test_superadmin_cannot_lock_themselves_out(self):
        self.client.force_authenticate(self.superadmin)
        url = f'/api/v1/accounts/users/{self.superadmin.id}/'
        self.assertEqual(self.client.patch(url, {'is_active': False}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(url, {'role': 'reader'}, format='json').status_code, 400)


    def test_delete_user(self):
        from news.models import Category, News

        url = f'/api/v1/accounts/users/{self.reader.id}/'
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.delete(url).status_code, 403)

        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.delete(f'/api/v1/accounts/users/{self.superadmin.id}/').status_code, 400)

        # An author can't be deleted: News.author cascades, so their articles would go too.
        author = make_user('author@example.com', 'reporter')
        category = Category.objects.create(name='Politics', slug='politics')
        News.objects.create(author=author, category=category, title='T', slug='t', body='b')
        self.assertEqual(self.client.delete(f'/api/v1/accounts/users/{author.id}/').status_code, 409)
        self.assertTrue(News.objects.filter(slug='t').exists())

        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.reader.id).exists())


class RegisterUsernameTests(APITestCase):
    def register(self, email, edition):
        return self.client.post(
            '/api/v1/auth/register/', {'email': email, 'password': 'Str0ngPass!x', 'edition': edition}, format='json',
        )

    def test_same_email_both_editions_and_same_local_part(self):
        # All three used to derive username "ram" and 500 on the unique constraint.
        for email, edition in (('ram@gmail.com', 'en'), ('ram@gmail.com', 'ne'), ('ram@yahoo.com', 'en')):
            response = self.register(email, edition)
            self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(sorted(User.objects.values_list('username', flat=True)), ['ram', 'ram2', 'ram3'])


class CreateAccountCommandTests(APITestCase):
    def run_cmd(self, *args):
        from django.core.management import call_command
        call_command('create_account', *args, '--password', 'Str0ngPass!x', stdout=open(os.devnull, 'w'))

    def test_creates_each_role(self):
        self.run_cmd('--role', 'superadmin', '--email', 'boss@site.com')
        self.run_cmd('--role', 'reporter', '--level', 'district', '--edition', 'en', '--email', 'd@site.com')
        self.run_cmd('--role', 'reporter', '--edition', 'ne', '--email', 'd@site.com')
        self.run_cmd('--role', 'reader', '--edition', 'en', '--email', 'u@site.com')

        boss = User.objects.get(email='boss@site.com')
        self.assertEqual((boss.edition, boss.role.name, boss.is_superuser, boss.is_staff), (None, 'superadmin', True, True))
        district = User.objects.get(email='d@site.com', edition='en')
        self.assertEqual(district.reporter_profile.level, 'district')
        self.assertEqual(User.objects.get(email='d@site.com', edition='ne').reporter_profile.level, 'ward')

        login = self.client.post('/api/v1/auth/admin/login/', {'email': 'boss@site.com', 'password': 'Str0ngPass!x'})
        self.assertEqual(login.status_code, 200)
        login = self.client.post(
            '/api/v1/auth/login/', {'email': 'd@site.com', 'password': 'Str0ngPass!x', 'edition': 'en'},
        )
        self.assertEqual(login.status_code, 200)

    def test_duplicate_needs_update_flag(self):
        from django.core.management.base import CommandError
        self.run_cmd('--role', 'reader', '--edition', 'en', '--email', 'u@site.com')
        with self.assertRaises(CommandError):
            self.run_cmd('--role', 'reporter', '--edition', 'en', '--email', 'u@site.com')
        self.run_cmd('--role', 'reporter', '--level', 'district', '--edition', 'en', '--email', 'u@site.com', '--update')
        self.assertEqual(User.objects.get(email='u@site.com').reporter_profile.level, 'district')

    def test_if_missing_creates_once_and_never_resets(self):
        from django.core.management import call_command
        self.run_cmd('--role', 'superadmin', '--email', 'boss@site.com', '--if-missing')
        call_command(
            'create_account', '--role', 'superadmin', '--email', 'boss@site.com', '--if-missing',
            '--password', 'Other0Pass!y', stdout=open(os.devnull, 'w'),
        )
        self.assertTrue(User.objects.get(email='boss@site.com').check_password('Str0ngPass!x'))


def make_photo(name='photo.png'):
    buffer = io.BytesIO()
    Image.new('RGB', (2, 2)).save(buffer, format='PNG')
    return SimpleUploadedFile(name, buffer.getvalue(), content_type='image/png')


@override_settings(MEDIA_ROOT=tempfile.mkdtemp())
class AdminCreateReporterTests(APITestCase):
    URL = '/api/v1/accounts/users/'
    PAYLOAD = {
        'email': 'new.reporter@site.com', 'password': 'Str0ngPass!x', 'full_name': 'New Reporter',
        'edition': 'en', 'reporter_level': 'district',
    }

    @classmethod
    def setUpTestData(cls):
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)
        cls.district = make_user('district@example.com', 'reporter')

    def test_only_superadmin_can_create(self):
        self.assertEqual(self.client.post(self.URL, self.PAYLOAD, format='json').status_code, 401)
        self.client.force_authenticate(self.district)
        self.assertEqual(self.client.post(self.URL, self.PAYLOAD, format='json').status_code, 403)

    def test_superadmin_creates_reporter_who_can_log_in(self):
        self.client.force_authenticate(self.superadmin)
        no_photo = self.client.post(self.URL, self.PAYLOAD, format='json')
        self.assertEqual(no_photo.status_code, 400)
        self.assertIn('photo', no_photo.data)

        response = self.client.post(self.URL, {**self.PAYLOAD, 'photo': make_photo()}, format='multipart')
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.data['role']['name'], 'reporter')
        self.assertEqual(response.data['reporter_profile']['level'], 'district')
        self.assertTrue(response.data['reporter_profile']['photo'])

        duplicate = self.client.post(self.URL, {**self.PAYLOAD, 'photo': make_photo()}, format='multipart')
        self.assertEqual(duplicate.status_code, 400)
        weak = self.client.post(
            self.URL, {**self.PAYLOAD, 'email': 'x@site.com', 'password': '123', 'photo': make_photo()}, format='multipart',
        )
        self.assertEqual(weak.status_code, 400)

        self.client.force_authenticate(None)
        login = self.client.post('/api/v1/auth/login/', {
            'email': 'new.reporter@site.com', 'password': 'Str0ngPass!x', 'edition': 'en',
        })
        self.assertEqual(login.status_code, 200)

    def test_ward_reporter_needs_a_ward(self):
        # Without one, no district reporter could be routed their submissions.
        self.client.force_authenticate(self.superadmin)
        response = self.client.post(
            self.URL,
            {**self.PAYLOAD, 'email': 'ward@site.com', 'reporter_level': 'ward', 'photo': make_photo()},
            format='multipart',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('ward', response.data)


GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com'
VERIFY = 'accounts.serializers.id_token.verify_oauth2_token'


def google_claims(sub='google-sub-1', email='ram@gmail.com', **extra):
    return {
        'iss': 'https://accounts.google.com', 'aud': GOOGLE_CLIENT_ID, 'sub': sub,
        'email': email, 'email_verified': True, 'name': 'Ram Bahadur', **extra,
    }


@override_settings(GOOGLE_CLIENT_ID=GOOGLE_CLIENT_ID)
class GoogleLoginTests(APITestCase):
    url = '/api/v1/auth/google/'

    def google_login(self, claims=None, edition='en', side_effect=None):
        with mock.patch(VERIFY, return_value=claims, side_effect=side_effect) as verify:
            response = self.client.post(self.url, {'credential': 'id-token', 'edition': edition}, format='json')
        return response, verify

    def assert_token_pair(self, response):
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(set(response.data), {'refresh', 'access'})

    def test_new_user_is_created_as_reader(self):
        response, verify = self.google_login(google_claims())
        self.assert_token_pair(response)
        self.assertEqual(verify.call_args.args[0], 'id-token')
        self.assertEqual(verify.call_args.args[2], GOOGLE_CLIENT_ID)

        user = User.objects.get(email='ram@gmail.com', edition='en')
        self.assertEqual(user.google_sub, 'google-sub-1')
        self.assertEqual(user.full_name, 'Ram Bahadur')
        self.assertEqual(user.role.name, 'reader')
        self.assertFalse(user.has_usable_password())

        me = self.client.get('/api/v1/me/', HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        self.assertEqual(me.data['email'], 'ram@gmail.com')

    def test_existing_email_account_is_linked(self):
        existing = make_user('Ram@Gmail.com', 'reader')
        response, _ = self.google_login(google_claims())
        self.assert_token_pair(response)
        existing.refresh_from_db()
        self.assertEqual(existing.google_sub, 'google-sub-1')
        self.assertTrue(existing.check_password('pw'))  # password login keeps working
        self.assertEqual(User.objects.count(), 1)

    def test_returning_google_user_logs_in_even_after_email_change(self):
        self.google_login(google_claims())
        response, _ = self.google_login(google_claims(email='ram.new@gmail.com'))
        self.assert_token_pair(response)
        self.assertEqual(User.objects.count(), 1)

    def test_editions_get_separate_accounts(self):
        self.google_login(google_claims(), edition='en')
        response, _ = self.google_login(google_claims(), edition='ne')
        self.assert_token_pair(response)
        self.assertEqual(set(User.objects.values_list('edition', flat=True)), {'en', 'ne'})

    def test_superadmin_falls_back_like_password_login(self):
        admin = make_user('admin@gmail.com', 'superadmin', edition=None, is_superuser=True)
        response, _ = self.google_login(google_claims(email='admin@gmail.com'))
        self.assert_token_pair(response)
        admin.refresh_from_db()
        self.assertEqual(admin.google_sub, 'google-sub-1')
        self.assertEqual(User.objects.count(), 1)

    def test_account_linked_to_other_google_account_is_rejected(self):
        make_user('ram@gmail.com', 'reader', google_sub='someone-else')
        response, _ = self.google_login(google_claims())
        self.assertEqual(response.status_code, 400)

    def test_unverified_email_is_rejected(self):
        response, _ = self.google_login(google_claims(email_verified=False))
        self.assertEqual(response.status_code, 400)
        self.assertIn('credential', response.data)
        self.assertFalse(User.objects.exists())

    def test_wrong_issuer_is_rejected(self):
        response, _ = self.google_login(google_claims(iss='https://evil.example.com'))
        self.assertEqual(response.status_code, 400)

    def test_invalid_token_is_rejected(self):
        response, _ = self.google_login(side_effect=ValueError('Token expired'))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['credential'], ['Invalid or expired Google sign-in token.'])

    def test_inactive_user_rejected_like_password_login(self):
        make_user('ram@gmail.com', 'reader', is_active=False)
        response, _ = self.google_login(google_claims())
        password_login = self.client.post(
            '/api/v1/auth/login/', {'email': 'ram@gmail.com', 'password': 'pw', 'edition': 'en'}, format='json',
        )
        self.assertIn(response.status_code, (401, 403))
        self.assertEqual(response.status_code, password_login.status_code)
        self.assertEqual(response.data, password_login.data)

    def test_missing_edition_is_rejected(self):
        with mock.patch(VERIFY, return_value=google_claims()):
            response = self.client.post(self.url, {'credential': 'id-token'}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('edition', response.data)

    @override_settings(GOOGLE_CLIENT_ID='')
    def test_disabled_without_client_id(self):
        response, verify = self.google_login(google_claims())
        self.assertEqual(response.status_code, 503)
        self.assertIn('not enabled', str(response.data['detail']))
        verify.assert_not_called()


class TeamTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        from .models import ReporterProfile
        cls.superadmin = make_user('chief@example.com', 'superadmin', edition=None, is_superuser=True, full_name='Chief')
        cls.ward = make_user('ward@example.com', 'reporter', full_name='Ward One')
        ReporterProfile.objects.create(user=cls.ward, level='ward', bio='Covers ward 5. More.')
        cls.national = make_user('nat@example.com', 'reporter', full_name='Nat')
        ReporterProfile.objects.create(user=cls.national, level='national')
        cls.ne = make_user('ne@example.com', 'reporter', edition='ne')
        ReporterProfile.objects.create(user=cls.ne, level='ward')
        cls.reader = make_user('reader@example.com', 'reader')

    def test_superadmin_stands_in_as_editor_in_chief(self):
        data = self.client.get('/api/v1/team/?edition=en').data
        self.assertEqual([m['id'] for m in data], [self.superadmin.id, self.national.id, self.ward.id])
        self.assertTrue(data[0]['is_editor_in_chief'])
        self.assertEqual((data[0]['designation'], data[0]['bio'], data[0]['social_links']), ('', '', {}))
        self.assertNotIn('email', data[1])

    def test_reporter_titled_editor_in_chief_replaces_superadmin(self):
        self.national.reporter_profile.designation = 'Editor-in-Chief'
        self.national.reporter_profile.save()
        data = self.client.get('/api/v1/team/?edition=en').data
        self.assertEqual([m['id'] for m in data], [self.national.id, self.ward.id])
        self.assertTrue(data[0]['is_editor_in_chief'])

    def test_detail_is_edition_scoped(self):
        self.assertEqual(self.client.get(f'/api/v1/team/{self.ne.id}/?edition=en').status_code, 404)
        self.assertEqual(self.client.get(f'/api/v1/team/{self.reader.id}/?edition=en').status_code, 404)
        self.assertEqual(self.client.get('/api/v1/team/').status_code, 400)

    def test_bio_set_by_reporter_or_superadmin_only(self):
        self.client.force_authenticate(self.ward)
        self.assertEqual(self.client.patch('/api/v1/me/', {'bio': ' Mine. '}, format='json').status_code, 200)
        self.ward.reporter_profile.refresh_from_db()
        self.assertEqual(self.ward.reporter_profile.bio, 'Mine.')
        self.client.force_authenticate(self.superadmin)
        r = self.client.patch(f'/api/v1/accounts/users/{self.ward.id}/', {'bio': 'By admin.'}, format='json')
        self.assertEqual(r.data['reporter_profile']['bio'], 'By admin.')
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.patch('/api/v1/me/', {'bio': 'x'}, format='json').status_code, 400)
