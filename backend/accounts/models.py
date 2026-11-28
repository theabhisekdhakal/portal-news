from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractUser
from django.conf import settings
from django.db import models

from common.models import Edition, TimeStampedModel


class Role(TimeStampedModel):
    class RoleName(models.TextChoices):
        SUPERADMIN = 'superadmin', 'Super Admin'
        REPORTER = 'reporter', 'Reporter'
        READER = 'reader', 'Reader'

    name = models.CharField(max_length=20, choices=RoleName.choices, unique=True)

    def __str__(self):
        return self.get_name_display()


class UserManager(BaseUserManager):
    """Custom manager so users authenticate with email instead of username."""

    def create_user(self, email, username=None, password=None, **extra_fields):
        if not email:
            raise ValueError('The Email field must be set')
        # Derived in User.save(); `createsuperuser` passes it because it is
        # the USERNAME_FIELD.
        extra_fields.pop('login_key', None)
        email = self.normalize_email(email)
        username = username or self.unique_username(email.split('@')[0])
        user = self.model(email=email, username=username, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, username=None, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        extra_fields.setdefault('edition', None)
        if 'role' not in extra_fields:
            extra_fields['role'], _ = Role.objects.get_or_create(name=Role.RoleName.SUPERADMIN)
        return self.create_user(email, username, password, **extra_fields)

    def unique_username(self, base):
        """`username` stays globally unique (AbstractUser) while email is only
        unique per edition, so the same email in both editions — or ram@gmail
        and ram@yahoo — needs a suffixed username instead of an IntegrityError."""
        base = base[:140] or 'user'
        username, n = base, 1
        while self.model.objects.filter(username__iexact=username).exists():
            n += 1
            username = f'{base}{n}'
        return username


class User(TimeStampedModel, AbstractUser):
    # `email` is deliberately NOT the USERNAME_FIELD and not unique on its own —
    # the same email must be able to hold a separate account per edition (CLAUDE.md
    # pasted-content Phase 1). Django requires USERNAME_FIELD to resolve to exactly
    # one row, so `login_key` (auto-derived from email+edition in `save()`, see
    # below) is the real unique identity; the edition-aware login flow (Phase 3)
    # still authenticates by email+edition, never by login_key directly.
    USERNAME_FIELD = 'login_key'
    REQUIRED_FIELDS = ['username', 'email']

    role = models.ForeignKey(Role, on_delete=models.SET_NULL, null=True, blank=True, related_name='users')
    ward = models.ForeignKey('locations.Ward', on_delete=models.SET_NULL, null=True, blank=True, related_name='users')
    full_name = models.CharField(max_length=150, blank=True)
    full_name_np = models.CharField(max_length=150, blank=True)
    email = models.EmailField()
    phone = models.CharField(max_length=20, blank=True)
    avatar = models.ImageField(upload_to='avatars/', blank=True, null=True)
    edition = models.CharField(
        max_length=2, choices=Edition.choices, null=True, blank=True,
        help_text='Null only for superadmin accounts, which manage both editions and are not tied to either one.',
    )
    login_key = models.CharField(max_length=180, unique=True, editable=False, blank=True)
    # Google's stable account ID (the ID token's `sub`), set on first "Continue
    # with Google" (accounts/views.py::GoogleLoginView). Unique per edition, not
    # globally: one Google account may hold an account in each edition.
    google_sub = models.CharField(max_length=255, blank=True, default='', editable=False)

    objects = UserManager()

    class Meta:
        indexes = [models.Index(fields=['email']), models.Index(fields=['edition'])]
        constraints = [
            models.UniqueConstraint(
                fields=['google_sub', 'edition'], condition=~models.Q(google_sub=''),
                name='unique_google_sub_per_edition',
            ),
        ]

    def save(self, *args, **kwargs):
        self.login_key = f'{self.email.lower()}::{self.edition or "admin"}'
        super().save(*args, **kwargs)

    def __str__(self):
        return self.email


class ReporterProfile(TimeStampedModel):
    class Level(models.TextChoices):
        """A ward reporter writes and submits articles for review; a district
        reporter approves/rejects those submissions within their own district;
        a national reporter does the same across their whole edition,
        regardless of district; an international reporter only writes and
        submits, like a ward reporter, and is reviewed by the superadmin alone
        (see news/selectors.py::review_queue)."""

        WARD = 'ward', 'Ward'
        DISTRICT = 'district', 'District'
        NATIONAL = 'national', 'National'
        INTERNATIONAL = 'international', 'International'

    # Levels that may approve/reject submissions (common/permissions.py::IsDistrictReporter).
    REVIEWER_LEVELS = (Level.DISTRICT, Level.NATIONAL)

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reporter_profile')
    bio = models.TextField(blank=True)
    designation = models.CharField(max_length=100, blank=True)
    level = models.CharField(max_length=20, choices=Level.choices, default=Level.WARD)
    photo = models.ImageField(upload_to='reporters/', blank=True, null=True)
    social_links = models.JSONField(default=dict, blank=True, help_text='e.g. {"facebook": "...", "twitter": "..."}')

    def __str__(self):
        return f'Reporter: {self.user.email}'
