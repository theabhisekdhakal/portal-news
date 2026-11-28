from datetime import date
from io import StringIO
from unittest import mock

from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APITestCase

from . import services
from .models import CalendarDay, Rashifal


class CalendarRangeTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        CalendarDay.objects.create(bs_date='2083-06-15', ad_date=date(2026, 10, 1), event='घटस्थापना', is_holiday=True)
        CalendarDay.objects.create(bs_date='2083-07-20', ad_date=date(2026, 11, 6))

    def test_range_returns_only_days_inside_it(self):
        response = self.client.get('/api/v1/calendar/?from=2026-09-17&to=2026-10-17')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([day['bs_date'] for day in response.data], ['2083-06-15'])

    def test_range_is_validated(self):
        self.assertEqual(self.client.get('/api/v1/calendar/').status_code, 400)
        self.assertEqual(self.client.get('/api/v1/calendar/?from=2026-10-17&to=2026-09-17').status_code, 400)
        self.assertEqual(self.client.get('/api/v1/calendar/?from=2026-01-01&to=2026-12-31').status_code, 400)

    def test_single_day_lookup_still_works(self):
        self.assertEqual(self.client.get('/api/v1/calendar/2083-06-15/').data['event'], 'घटस्थापना')
        self.assertEqual(self.client.get('/api/v1/calendar/2083-01-01/').status_code, 404)


TODAY = date(2026, 10, 2)  # a Friday, in BS month असोज


class RashifalGeneratorTests(TestCase):
    def test_reading_is_deterministic_and_differs_between_signs(self):
        first = services.generate_prediction('mesh', 'daily', TODAY)
        self.assertEqual(first, services.generate_prediction('mesh', 'daily', TODAY))
        self.assertNotEqual(first, services.generate_prediction('brish', 'daily', TODAY))
        nepali, english = first
        self.assertIn('शुभ अंक', nepali)
        self.assertIn('lucky number', english)

    def test_weekly_reading_holds_for_the_whole_week(self):
        monday, sunday, next_monday = date(2026, 9, 28), date(2026, 10, 4), date(2026, 10, 5)
        self.assertEqual(
            services.generate_prediction('tula', 'weekly', monday),
            services.generate_prediction('tula', 'weekly', sunday),
        )
        self.assertNotEqual(
            services.generate_prediction('tula', 'weekly', sunday),
            services.generate_prediction('tula', 'weekly', next_monday),
        )

    def test_monthly_reading_names_the_bs_month(self):
        nepali, english = services.generate_prediction('meen', 'monthly', TODAY)
        self.assertTrue(nepali.startswith('असोज महिनामा '))
        self.assertTrue(english.startswith('This month, '))


class RashifalFetchTests(TestCase):
    def test_live_text_is_saved_with_generated_nepali(self):
        with mock.patch.object(services, '_fetch_primary', return_value='Live reading.') as primary:
            results = services.fetch_and_save_rashifal(TODAY, periods=('daily',))
        self.assertEqual(primary.call_count, 12)
        self.assertEqual(set(results.values()), {Rashifal.Source.FREE_HOROSCOPE_API})
        row = Rashifal.objects.get(sign='mesh', period='daily', date=TODAY)
        self.assertEqual(row.prediction_en, 'Live reading.')
        self.assertEqual(row.prediction_np, services.generate_prediction('mesh', 'daily', TODAY)[0])

    def test_api_outage_falls_back_to_the_generator_and_stops_retrying(self):
        with mock.patch.object(services, '_fetch_primary', return_value=None) as primary:
            results = services.fetch_and_save_rashifal(TODAY)
        self.assertEqual(primary.call_count, services.MAX_CONSECUTIVE_FAILURES)
        self.assertEqual(set(results.values()), {Rashifal.Source.GENERATOR})
        self.assertEqual(Rashifal.objects.filter(date=TODAY).count(), 36)
        self.assertTrue(all(Rashifal.objects.filter(date=TODAY).values_list('prediction_en', flat=True)))

    def test_refetching_updates_rows_instead_of_duplicating(self):
        services.ensure_rashifal_for_date(TODAY)
        with mock.patch.object(services, '_fetch_primary', return_value='Live reading.'):
            services.fetch_and_save_rashifal(TODAY)
        self.assertEqual(Rashifal.objects.filter(date=TODAY).count(), 36)
        self.assertFalse(Rashifal.objects.filter(date=TODAY, source=Rashifal.Source.GENERATOR).exists())

    def test_command(self):
        out = StringIO()
        with mock.patch.object(services, '_fetch_primary', return_value='Live reading.'):
            call_command('fetch_rashifal', '--date', '2026-10-02', '--period', 'daily', stdout=out)
        self.assertIn('Rashifal for 2026-10-02 -> freehoroscopeapi: 12', out.getvalue())


@override_settings(RASHIFAL_AUTO_FETCH=False)
class RashifalApiTests(APITestCase):
    def setUp(self):
        patcher = mock.patch.object(services, 'today_in_nepal', return_value=TODAY)
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_todays_readings_always_exist(self):
        self.assertEqual(Rashifal.objects.count(), 0)
        response = self.client.get('/api/v1/rashifal/?period=daily&date=2026-10-02&page_size=100')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 12)
        self.assertEqual({r['source'] for r in response.data['results']}, {'generator'})
        self.assertTrue(all(r['prediction_np'] and r['prediction_en'] for r in response.data['results']))

        one = self.client.get('/api/v1/rashifal/?sign=simha&period=monthly&date=2026-10-02')
        self.assertEqual(one.data['count'], 1)
        # A second request must not create a second set.
        self.assertEqual(Rashifal.objects.count(), 36)

    def test_generator_never_overwrites_a_live_row(self):
        Rashifal.objects.create(
            sign='mesh', period='daily', date=TODAY, prediction_np='np', prediction_en='Live reading.',
            source=Rashifal.Source.FREE_HOROSCOPE_API,
        )
        response = self.client.get('/api/v1/rashifal/?sign=mesh&period=daily&date=2026-10-02')
        self.assertEqual(response.data['results'][0]['prediction_en'], 'Live reading.')

    def test_other_dates_are_not_generated(self):
        self.assertEqual(self.client.get('/api/v1/rashifal/?period=daily&date=2020-01-01').data['count'], 0)


class RashifalBackgroundRefreshTests(TestCase):
    def setUp(self):
        services._last_refresh_attempt.clear()
        self.addCleanup(services._last_refresh_attempt.clear)

    def test_starts_once_while_generator_rows_remain(self):
        services.ensure_rashifal_for_date(TODAY)
        with mock.patch.object(services.threading, 'Thread') as thread:
            self.assertTrue(services.refresh_in_background(TODAY))
            self.assertFalse(services.refresh_in_background(TODAY))  # already attempted this hour
        thread.assert_called_once()

    def test_does_nothing_once_the_day_is_live_or_when_disabled(self):
        services.ensure_rashifal_for_date(TODAY)
        with mock.patch.object(services.threading, 'Thread') as thread:
            with override_settings(RASHIFAL_AUTO_FETCH=False):
                self.assertFalse(services.refresh_in_background(TODAY))
            Rashifal.objects.filter(date=TODAY).update(source=Rashifal.Source.FREE_HOROSCOPE_API)
            self.assertFalse(services.refresh_in_background(TODAY))
        thread.assert_not_called()
