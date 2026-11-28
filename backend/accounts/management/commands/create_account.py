import getpass
import sys

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import ReporterProfile, Role, User
from common.models import Edition
from locations.models import Ward


class Command(BaseCommand):
    help = (
        'Create (or with --update, modify) one account: a superadmin (no edition), '
        'a ward/district reporter, or a reader. Prompts for the password when '
        '--password is omitted.\n\n'
        'Examples:\n'
        '  manage.py create_account --role superadmin --email admin@site.com\n'
        '  manage.py create_account --role reporter --level ward --edition en --email r@site.com --ward 12\n'
        '  manage.py create_account --role reporter --level district --edition ne --email d@site.com\n'
        '  manage.py create_account --role reader --edition en --email u@site.com'
    )

    def add_arguments(self, parser):
        parser.add_argument('--role', required=True, choices=Role.RoleName.values)
        parser.add_argument('--email', required=True)
        parser.add_argument(
            '--edition', choices=Edition.values,
            help='Required for reporter/reader. Superadmins have no edition.',
        )
        parser.add_argument(
            '--level', choices=ReporterProfile.Level.values, default=ReporterProfile.Level.WARD,
            help='Reporter only: ward (writes, submits for review) or district (reviews). Default: ward.',
        )
        parser.add_argument('--password', help='Omit to be prompted (keeps it out of shell history).')
        parser.add_argument('--full-name', default='')
        parser.add_argument('--username', help='Defaults to the part of the email before @, made unique.')
        parser.add_argument('--phone', default='')
        parser.add_argument('--ward', type=int, help='Ward id. Ties a district reporter to that ward\'s district.')
        parser.add_argument('--designation', default='', help='Reporter only: label on the public profile.')
        parser.add_argument(
            '--update', action='store_true',
            help='If the account already exists, update its role/level/password instead of failing.',
        )
        parser.add_argument(
            '--if-missing', action='store_true',
            help='If the account already exists, leave it untouched and exit 0 (for container init).',
        )

    def handle(self, *args, **opts):
        role_name = opts['role']
        email = User.objects.normalize_email(opts['email'].strip())
        is_superadmin = role_name == Role.RoleName.SUPERADMIN
        edition = None if is_superadmin else opts['edition']
        if not is_superadmin and not edition:
            raise CommandError(f'--edition (en or ne) is required for a {role_name} account.')
        if is_superadmin and opts['edition']:
            self.stderr.write(self.style.WARNING('Ignoring --edition: superadmins manage both editions.'))

        ward = None
        if opts['ward'] is not None:
            ward = Ward.objects.filter(pk=opts['ward']).first()
            if ward is None:
                raise CommandError(f'Ward id {opts["ward"]} does not exist (run seed_locations first?).')

        existing = User.objects.filter(email__iexact=email, edition=edition).first()
        if existing and opts['if_missing']:
            self.stdout.write(f'{email} already has a {edition or "superadmin"} account; leaving it as is.')
            return
        if existing and not opts['update']:
            raise CommandError(
                f'{email} already has a {edition or "superadmin"} account. Re-run with --update to modify it.'
            )
        if opts['username'] and User.objects.filter(username__iexact=opts['username']).exclude(
            pk=getattr(existing, 'pk', None)
        ).exists():
            raise CommandError(f'Username "{opts["username"]}" is taken.')

        password = opts['password']
        if password is None and not existing:
            password = self.prompt_password()
        if password is not None:
            try:
                validate_password(password, User(email=email, full_name=opts['full_name']))
            except ValidationError as e:
                raise CommandError('Password rejected: ' + ' '.join(e.messages))

        role, _ = Role.objects.get_or_create(name=role_name)
        with transaction.atomic():
            user = existing or User(email=email, edition=edition)
            user.role = role
            user.is_active = True
            user.is_staff = is_superadmin
            user.is_superuser = is_superadmin
            if opts['username']:
                user.username = opts['username']
            elif not user.username:
                user.username = User.objects.unique_username(email.split('@')[0])
            for field, value in (('full_name', opts['full_name']), ('phone', opts['phone'])):
                if value:
                    setattr(user, field, value)
            if ward is not None:
                user.ward = ward
            if password is not None:
                user.set_password(password)
            user.save()

            if role_name == Role.RoleName.REPORTER:
                profile, _ = ReporterProfile.objects.get_or_create(user=user)
                profile.level = opts['level']
                if opts['designation']:
                    profile.designation = opts['designation']
                profile.save()

        action = 'Updated' if existing else 'Created'
        detail = f'{role_name}' + (f' ({opts["level"]})' if role_name == Role.RoleName.REPORTER else '')
        self.stdout.write(self.style.SUCCESS(
            f'{action} {detail}: {user.email} / edition={user.edition or "none (superadmin)"} / username={user.username}'
        ))
        login = '/api/v1/auth/admin/login/ with email+password' if is_superadmin else \
            f'/api/v1/auth/login/ with email+password+edition={edition}'
        self.stdout.write(f'Log in via {login}')

    def prompt_password(self):
        if not sys.stdin.isatty():
            raise CommandError('No TTY to prompt on: pass --password.')
        while True:
            p1 = getpass.getpass('Password: ')
            p2 = getpass.getpass('Password (again): ')
            if p1 and p1 == p2:
                return p1
            self.stderr.write('Passwords empty or do not match, try again.')
