from rest_framework.test import APITestCase

from accounts.models import Role, User

from .models import Note


def make_user(email):
    role, _ = Role.objects.get_or_create(name='reader')
    return User.objects.create_user(email=email, password='pw', role=role, edition='en')


class NoteTests(APITestCase):
    def setUp(self):
        self.user = make_user('ram@example.com')
        self.client.force_authenticate(self.user)

    def test_anonymous_cannot_list(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/v1/notes/').status_code, 401)

    def test_create_sets_owner(self):
        response = self.client.post('/api/v1/notes/', {'title': 'Buy milk', 'body': 'Two litres', 'date': '2026-10-20'}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Note.objects.get().user, self.user)

    def test_body_is_required(self):
        response = self.client.post('/api/v1/notes/', {'title': 'Empty', 'body': ''}, format='json')
        self.assertEqual(response.status_code, 400)

    def test_only_own_notes_are_visible(self):
        other = make_user('sita@example.com')
        theirs = Note.objects.create(user=other, body='Private')
        Note.objects.create(user=self.user, body='Mine')

        response = self.client.get('/api/v1/notes/')
        self.assertEqual([n['body'] for n in response.data['results']], ['Mine'])
        self.assertEqual(self.client.delete(f'/api/v1/notes/{theirs.id}/').status_code, 404)
        self.assertTrue(Note.objects.filter(pk=theirs.pk).exists())

    def test_filter_by_date(self):
        Note.objects.create(user=self.user, body='Dashain', date='2026-10-20')
        Note.objects.create(user=self.user, body='Undated')
        response = self.client.get('/api/v1/notes/', {'date': '2026-10-20'})
        self.assertEqual([n['body'] for n in response.data['results']], ['Dashain'])
