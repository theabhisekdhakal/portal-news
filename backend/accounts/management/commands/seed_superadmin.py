import os

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

from accounts.serializers import SuperadminTokenObtainPairSerializer

# Dev-only fallback login, used when .env sets no SUPERADMIN_* values and
# DEBUG=True. Refused with DEBUG=False — it is public (it's in the repo).
DEV_EMAIL = 'superadmin@newsportal.local'
DEV_PASSWORD = 'ChangeMe123!'


class Command(BaseCommand):
    help = (
        'Create the superadmin, or reset its password, from SUPERADMIN_EMAIL / '
        'SUPERADMIN_PASSWORD (falling back to a dev login when DEBUG=True), then '
        'verify the login works. Idempotent — container init runs it on every up.'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email', help='Overrides SUPERADMIN_EMAIL.')
        parser.add_argument('--password', help='Overrides SUPERADMIN_PASSWORD.')

    def handle(self, *args, **opts):
        email = opts['email'] or os.environ.get('SUPERADMIN_EMAIL', '').strip()
        password = opts['password'] or os.environ.get('SUPERADMIN_PASSWORD', '')

        if bool(email) != bool(password):
            raise CommandError('Set both SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD, or neither.')
        if not email:
            if not settings.DEBUG:
                self.stdout.write(self.style.WARNING(
                    'SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD not set and DEBUG=False — skipping superadmin.'
                ))
                return
            email, password = DEV_EMAIL, DEV_PASSWORD
            self.stdout.write(self.style.WARNING(
                f'SUPERADMIN_* not set; using the dev login {DEV_EMAIL} / {DEV_PASSWORD} (DEBUG=True only).'
            ))

        call_command(
            'create_account', role='superadmin', update=True,
            email=email, password=password, full_name='Super Admin',
            stdout=self.stdout, stderr=self.stderr,
        )

        serializer = SuperadminTokenObtainPairSerializer(data={'email': email, 'password': password})
        try:
            ok = serializer.is_valid()
        except Exception:
            ok = False
        if not ok:
            raise CommandError(f'Superadmin login check FAILED for {email}.')
        self.stdout.write(self.style.SUCCESS(f'Superadmin login check OK: {email}'))
