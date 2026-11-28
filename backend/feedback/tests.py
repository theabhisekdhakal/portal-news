from rest_framework.test import APITestCase

from accounts.tests import make_user

from .models import CompanyDetails, Enquiry, Feedback


class FeedbackTests(APITestCase):
    def test_anonymous_reader_can_submit(self):
        response = self.client.post('/api/v1/feedback/', {'message': 'Great site.', 'edition': 'ne'}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Feedback.objects.get().message, 'Great site.')

    def test_message_is_required(self):
        response = self.client.post('/api/v1/feedback/', {'name': 'Ram', 'message': ''}, format='json')
        self.assertEqual(response.status_code, 400)


class EnquiryTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)
        cls.reader = make_user('reader@example.com', 'reader')

    def send(self, **overrides):
        payload = {'name': 'Sita', 'email': 'sita@example.com', 'subject': 'Advertising', 'message': 'Rates?', 'edition': 'en', **overrides}
        return self.client.post('/api/v1/contact/', payload, format='json')

    def test_anonymous_reader_can_send_and_cannot_mark_read(self):
        response = self.send(is_read=True)
        self.assertEqual(response.status_code, 201, response.data)
        enquiry = Enquiry.objects.get()
        self.assertEqual(enquiry.subject, 'Advertising')
        self.assertFalse(enquiry.is_read)

    def test_name_email_subject_message_required(self):
        for field in ['name', 'email', 'subject', 'message']:
            self.assertEqual(self.send(**{field: ''}).status_code, 400, field)

    def test_inbox_is_superadmin_only(self):
        self.send()
        self.assertEqual(self.client.get('/api/v1/enquiries/').status_code, 401)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.get('/api/v1/enquiries/').status_code, 403)
        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.get('/api/v1/enquiries/').status_code, 200)

    def test_superadmin_marks_read_but_cannot_edit_message_then_deletes(self):
        self.send()
        enquiry = Enquiry.objects.get()
        self.client.force_authenticate(self.superadmin)
        url = f'/api/v1/enquiries/{enquiry.id}/'

        response = self.client.patch(url, {'is_read': True, 'message': 'changed'}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        enquiry.refresh_from_db()
        self.assertTrue(enquiry.is_read)
        self.assertEqual(enquiry.message, 'Rates?')

        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(Enquiry.objects.exists())


class CompanyDetailsTests(APITestCase):
    URL = '/api/v1/company-details/'

    @classmethod
    def setUpTestData(cls):
        cls.superadmin = make_user('admin@example.com', 'superadmin', edition=None, is_superuser=True)
        cls.reader = make_user('reader@example.com', 'reader')

    def test_anyone_can_read_the_defaults(self):
        response = self.client.get(self.URL)
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['name'], 'Nepali Awaz')
        self.assertEqual(response.data['phone'], 'XXXXXXXXXX')

    def test_superadmin_can_edit_and_there_stays_one_row(self):
        self.client.force_authenticate(self.superadmin)
        response = self.client.patch(self.URL, {'phone': '9800000000', 'address': ''}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.client.force_authenticate(None)
        response = self.client.get(self.URL)
        self.assertEqual(response.data['phone'], '9800000000')
        self.assertEqual(response.data['address'], '')
        self.assertEqual(CompanyDetails.objects.count(), 1)

    def test_only_superadmin_can_edit(self):
        self.assertEqual(self.client.patch(self.URL, {'phone': '1'}, format='json').status_code, 401)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.patch(self.URL, {'phone': '1'}, format='json').status_code, 403)
        self.assertEqual(self.client.put(self.URL, {'name': 'x'}, format='json').status_code, 403)

    def test_company_name_is_required_and_email_validated(self):
        self.client.force_authenticate(self.superadmin)
        self.assertEqual(self.client.patch(self.URL, {'name': ''}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(self.URL, {'email': 'nope'}, format='json').status_code, 400)
