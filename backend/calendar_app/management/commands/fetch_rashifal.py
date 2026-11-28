from collections import Counter

from django.core.management.base import BaseCommand, CommandError
from django.utils.dateparse import parse_date

from calendar_app.models import Rashifal
from calendar_app.services import fetch_and_save_rashifal, today_in_nepal


class Command(BaseCommand):
    help = (
        "Fetch today's rashifal (horoscope) for all 12 signs from the live API "
        '(freehoroscopeapi.com, falling back to API Ninjas for daily readings if that fails) '
        'and save it. Safe to rerun. Run once daily — see the cron line in the project docs — '
        'to pre-warm the day before readers hit the API; a fast, network-free template '
        "fallback self-heals in the meantime if this hasn't run yet (see calendar_app/services.py)."
    )

    def add_arguments(self, parser):
        parser.add_argument('--date', type=str, help='YYYY-MM-DD, Nepal-local (default: today)')
        parser.add_argument(
            '--period', action='append', choices=Rashifal.Period.values,
            help='Limit to one period (repeatable). Default: daily, weekly, and monthly.',
        )

    def handle(self, *args, **options):
        if options.get('date'):
            for_date = parse_date(options['date'])
            if for_date is None:
                raise CommandError(f'Invalid --date {options["date"]!r}, expected YYYY-MM-DD')
        else:
            for_date = today_in_nepal()
        periods = tuple(options.get('period') or ('daily', 'weekly', 'monthly'))

        results = fetch_and_save_rashifal(for_date, periods=periods)

        by_source = Counter(results.values())
        summary = ', '.join(f'{source}: {count}' for source, count in sorted(by_source.items()))
        self.stdout.write(self.style.SUCCESS(f'Rashifal for {for_date} -> {summary}'))
