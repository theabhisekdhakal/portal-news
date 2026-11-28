import json
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from locations.models import MAX_WARDS, District, Municipality, Province, Ward

DATA_DIR = Path(__file__).resolve().parent.parent.parent / 'seeds' / 'data'


class Command(BaseCommand):
    help = (
        'Seed Province / District / Municipality / Ward from the JSON files in '
        'locations/seeds/data/ (ward counts: Department of Postal Services, via '
        'github.com/Forgesaroj/nepal-reference-data, MIT, retrieved 2026-09-27). '
        'Files in '
        'locations/seeds/data/. Safe to re-run — existing rows are matched by their '
        'unique code and updated in place.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--municipalities-only', action='store_true',
            help='Skip provinces/districts and only (re)load municipalities + wards.',
        )

    def handle(self, *args, **options):
        if not options['municipalities_only']:
            self.seed_provinces()
            self.seed_districts()
        self.seed_municipalities()
        self.stdout.write(self.style.SUCCESS('Location seed complete.'))

    def _load(self, filename):
        with open(DATA_DIR / filename, encoding='utf-8') as f:
            return json.load(f)

    @transaction.atomic
    def seed_provinces(self):
        rows = self._load('provinces.json')
        for row in rows:
            Province.objects.update_or_create(
                code=row['code'],
                defaults={'name': row['name'], 'name_np': row.get('name_np', '')},
            )
        self.stdout.write(f'  provinces: {len(rows)}')

    @transaction.atomic
    def seed_districts(self):
        rows = self._load('districts.json')
        provinces = {p.code: p for p in Province.objects.all()}
        skipped = 0
        for row in rows:
            province = provinces.get(row['province_code'])
            if province is None:
                self.stderr.write(f"  skip district {row['name']!r}: unknown province_code {row['province_code']!r}")
                skipped += 1
                continue
            District.objects.update_or_create(
                code=row['code'],
                defaults={'name': row['name'], 'name_np': row.get('name_np', ''), 'province': province},
            )
        self.stdout.write(f'  districts: {len(rows) - skipped} (skipped {skipped})')

    @transaction.atomic
    def seed_municipalities(self):
        rows = self._load('municipalities.json')
        districts = {d.code: d for d in District.objects.all()}
        skipped = 0
        wards_created = 0
        for row in rows:
            district = districts.get(row['district_code'])
            if district is None:
                self.stderr.write(f"  skip municipality {row['name']!r}: unknown district_code {row['district_code']!r}")
                skipped += 1
                continue
            if not 0 <= row['total_wards'] <= MAX_WARDS:
                self.stderr.write(f"  skip municipality {row['name']!r}: total_wards {row['total_wards']} is outside 0-{MAX_WARDS}")
                skipped += 1
                continue
            municipality, _ = Municipality.objects.update_or_create(
                code=row['code'],
                defaults={
                    'district': district,
                    'name': row['name'],
                    'name_np': row.get('name_np', ''),
                    'type': row['type'],
                    'total_wards': row['total_wards'],
                },
            )
            existing = set(municipality.wards.values_list('ward_number', flat=True))
            missing = [n for n in range(1, row['total_wards'] + 1) if n not in existing]
            Ward.objects.bulk_create([Ward(municipality=municipality, ward_number=n) for n in missing])
            wards_created += len(missing)
        self.stdout.write(f'  municipalities: {len(rows) - skipped} (skipped {skipped}), wards created: {wards_created}')
