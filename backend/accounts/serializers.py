from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework import serializers, status
from rest_framework.exceptions import APIException
from rest_framework_simplejwt.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from common.models import Edition
from .models import ReporterProfile, Role, User


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ['id', 'name']


class ReporterProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReporterProfile
        fields = ['bio', 'designation', 'photo', 'social_links', 'level']


class TeamMemberSerializer(serializers.ModelSerializer):
    """Public "Our teams" card/profile for one reporter. Only what bylines
    already expose (name, photo, designation, bio, links) — never email,
    phone or account state."""

    photo = serializers.SerializerMethodField()
    designation = serializers.CharField(source='reporter_profile.designation', default='')
    level = serializers.CharField(source='reporter_profile.level', default='')
    bio = serializers.CharField(source='reporter_profile.bio', default='')
    social_links = serializers.JSONField(source='reporter_profile.social_links', default=dict)

    # The top of the org chart: a reporter titled Editor-in-Chief, else the
    # superadmin standing in for one (TeamViewSet picks who).
    is_editor_in_chief = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'full_name', 'full_name_np', 'photo', 'designation', 'level', 'bio', 'social_links', 'is_editor_in_chief']

    def get_is_editor_in_chief(self, user):
        return user.pk == self.context.get('editor_in_chief_id')

    def to_representation(self, instance):
        # The superadmin standing in as Editor-in-Chief has no ReporterProfile:
        # keep the profile fields' types stable ('' / {}) rather than null.
        data = super().to_representation(instance)
        for field in ('designation', 'level', 'bio'):
            data[field] = data[field] or ''
        data['social_links'] = data['social_links'] or {}
        return data

    def get_photo(self, user):
        # Same fallback as news AuthorSummarySerializer: the reporter's
        # superadmin-set profile photo when the account has no avatar.
        profile = getattr(user, 'reporter_profile', None)
        image = user.avatar or (profile.photo if profile else None)
        if not image:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(image.url) if request else image.url


class UserSerializer(serializers.ModelSerializer):
    role = RoleSerializer(read_only=True)
    reporter_profile = ReporterProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'username', 'full_name', 'full_name_np', 'phone', 'avatar',
            'role', 'ward', 'edition', 'is_active', 'date_joined', 'reporter_profile',
        ]
        read_only_fields = ['id', 'email', 'username', 'role', 'edition', 'is_active', 'date_joined']


BIO_MAX_LENGTH = 1000


class MeUpdateSerializer(serializers.ModelSerializer):
    # A reporter's own description for the public "Our teams" page
    # (ReporterProfile.bio). Readers and superadmins have no profile to hold it.
    bio = serializers.CharField(source='reporter_profile.bio', required=False, allow_blank=True, max_length=BIO_MAX_LENGTH)

    class Meta:
        model = User
        fields = ['full_name', 'full_name_np', 'phone', 'avatar', 'ward', 'bio']

    def validate(self, attrs):
        if 'reporter_profile' in attrs and not ReporterProfile.objects.filter(user=self.instance).exists():
            raise serializers.ValidationError({'bio': ['Only reporters have a team-page description.']})
        return attrs

    def update(self, instance, validated_data):
        profile_data = validated_data.pop('reporter_profile', None)
        instance = super().update(instance, validated_data)
        if profile_data is not None:
            profile = instance.reporter_profile
            profile.bio = profile_data['bio'].strip()
            profile.save(update_fields=['bio', 'updated_at'])
        return instance


class AdminUserUpdateSerializer(serializers.Serializer):
    """Superadmin-only writes on another user's account (`PATCH
    accounts/users/{id}/`) — the fields `UserSerializer` deliberately keeps
    read-only for the user themselves. `reporter_level` only applies to a
    reporter; promoting someone to reporter creates their `ReporterProfile`."""

    role = serializers.ChoiceField(choices=Role.RoleName.choices, required=False)
    is_active = serializers.BooleanField(required=False)
    reporter_level = serializers.ChoiceField(choices=ReporterProfile.Level.choices, required=False)
    # The reporter's "Our teams" description: the superadmin can write or
    # correct it; the reporter can also set it themselves via PATCH /me/.
    bio = serializers.CharField(required=False, allow_blank=True, max_length=BIO_MAX_LENGTH)

    def validate(self, attrs):
        request = self.context['request']
        if self.instance == request.user and ('role' in attrs or attrs.get('is_active') is False):
            raise serializers.ValidationError('You cannot change your own role or deactivate your own account.')
        return attrs

    def update(self, instance, validated_data):
        if 'role' in validated_data:
            instance.role, _ = Role.objects.get_or_create(name=validated_data['role'])
        if 'is_active' in validated_data:
            instance.is_active = validated_data['is_active']
        instance.save()

        if getattr(instance.role, 'name', None) == Role.RoleName.REPORTER:
            profile, _ = ReporterProfile.objects.get_or_create(user=instance)
            changed = []
            if 'reporter_level' in validated_data and profile.level != validated_data['reporter_level']:
                profile.level = validated_data['reporter_level']
                changed.append('level')
            if 'bio' in validated_data:
                profile.bio = validated_data['bio'].strip()
                changed.append('bio')
            if changed:
                profile.save(update_fields=[*changed, 'updated_at'])
            # Keep the (possibly select_related-cached) reverse relation in
            # sync so `to_representation` below returns what was just saved.
            instance.reporter_profile = profile
        return instance

    def to_representation(self, instance):
        return UserSerializer(instance, context=self.context).data


class AdminReporterCreateSerializer(serializers.ModelSerializer):
    """Superadmin-only `POST accounts/users/` (multipart, for the photo) —
    the only way a reporter account comes into existence; public
    registration always creates a reader. The photo is required: it's the
    reporter's public profile picture (ReporterProfile.photo)."""

    password = serializers.CharField(write_only=True)
    edition = serializers.ChoiceField(choices=Edition.choices)
    reporter_level = serializers.ChoiceField(choices=ReporterProfile.Level.choices, default=ReporterProfile.Level.WARD)
    designation = serializers.CharField(max_length=100, required=False, allow_blank=True)
    photo = serializers.ImageField(write_only=True)

    class Meta:
        model = User
        fields = [
            'email', 'username', 'password', 'full_name', 'full_name_np', 'phone', 'ward',
            'edition', 'reporter_level', 'designation', 'photo',
        ]
        extra_kwargs = {'username': {'required': False}}

    def validate(self, attrs):
        if User.objects.filter(email__iexact=attrs['email'], edition=attrs['edition']).exists():
            raise serializers.ValidationError(
                {'email': ['An account with this email already exists in this edition.']},
            )
        # Their ward's district decides which district reporter reviews their
        # submissions (news/selectors.py::review_queue).
        if attrs['reporter_level'] == ReporterProfile.Level.WARD and not attrs.get('ward'):
            raise serializers.ValidationError({'ward': ['A ward reporter needs a ward.']})
        try:
            validate_password(attrs['password'], User(email=attrs['email'], full_name=attrs.get('full_name', '')))
        except DjangoValidationError as e:
            raise serializers.ValidationError({'password': list(e.messages)})
        return attrs

    def create(self, validated_data):
        password = validated_data.pop('password')
        level = validated_data.pop('reporter_level')
        designation = validated_data.pop('designation', '')
        photo = validated_data.pop('photo')
        role, _ = Role.objects.get_or_create(name=Role.RoleName.REPORTER)
        with transaction.atomic():
            user = User.objects.create_user(password=password, role=role, **validated_data)
            ReporterProfile.objects.create(user=user, level=level, designation=designation, photo=photo)
        return user

    def to_representation(self, instance):
        return UserSerializer(instance, context=self.context).data


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    # Public registration only ever creates a reader/reporter account for one
    # edition — superadmin accounts (edition=None) are never self-service, see
    # CLAUDE.md pasted-content Phase 1/3.
    edition = serializers.ChoiceField(choices=Edition.choices)

    class Meta:
        model = User
        fields = ['email', 'username', 'password', 'full_name', 'full_name_np', 'phone', 'ward', 'edition']
        extra_kwargs = {'username': {'required': False}}

    def validate(self, attrs):
        if User.objects.filter(email__iexact=attrs['email'], edition=attrs['edition']).exists():
            raise serializers.ValidationError(
                {'email': ['An account with this email already exists in this edition.']},
            )
        return attrs

    def create(self, validated_data):
        password = validated_data.pop('password')
        reader_role, _ = Role.objects.get_or_create(name=Role.RoleName.READER)
        user = User.objects.create_user(password=password, role=reader_role, **validated_data)
        return user


class EditionTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Logs in by (email, edition) instead of simplejwt's default
    `username_field` lookup — email is no longer globally unique
    (`User.USERNAME_FIELD` is `login_key`, see accounts/models.py), so this
    validates directly rather than going through Django's `authenticate()`,
    which would raise `MultipleObjectsReturned` once the same email exists in
    both editions. Embeds an `edition` claim in the issued tokens so API
    permission checks can verify it against the request's own `?edition=`
    (see common/permissions.py::MatchesEdition)."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields.pop(self.username_field, None)
        self.fields['email'] = serializers.EmailField()
        self.fields['edition'] = serializers.ChoiceField(choices=Edition.choices)

    def validate(self, attrs):
        email = attrs['email']
        edition = attrs['edition']
        password = attrs['password']

        user = User.objects.filter(email__iexact=email, edition=edition).first()
        if user is None:
            # A superadmin has one edition-less account that works from either
            # edition's login; its token carries no edition claim (MatchesEdition
            # treats that as access to both).
            user = User.objects.filter(email__iexact=email, edition__isnull=True).filter(
                Q(is_superuser=True) | Q(role__name='superadmin')
            ).first()
        if user is None or not user.check_password(password):
            label = dict(Edition.choices).get(edition, edition)
            raise AuthenticationFailed(f'No {label} edition account found for this email and password.')
        if not user.is_active:
            raise AuthenticationFailed('This account is inactive.')

        refresh = self.get_token(user)
        return {'refresh': str(refresh), 'access': str(refresh.access_token)}

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['edition'] = user.edition
        return token


class SuperadminTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Superadmin-only login (`auth/admin/login/`) — never edition-scoped,
    since a superadmin manages both editions from one unprefixed dashboard."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields.pop(self.username_field, None)
        self.fields['email'] = serializers.EmailField()

    def validate(self, attrs):
        email = attrs['email']
        password = attrs['password']

        user = User.objects.filter(email__iexact=email, edition__isnull=True).first()
        is_superadmin = user and (user.is_superuser or getattr(getattr(user, 'role', None), 'name', None) == 'superadmin')
        if not is_superadmin or not user.check_password(password):
            raise AuthenticationFailed('Invalid superadmin credentials.')
        if not user.is_active:
            raise AuthenticationFailed('This account is inactive.')

        refresh = self.get_token(user)
        return {'refresh': str(refresh), 'access': str(refresh.access_token)}


class GoogleUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_code = 'google_login_unavailable'


GOOGLE_ISSUERS = ('accounts.google.com', 'https://accounts.google.com')


class GoogleLoginSerializer(serializers.Serializer):
    """"Continue with Google" (`auth/google/`): the frontend's Google Identity
    Services button hands the browser a Google ID token (`credential`), which
    is verified here against `GOOGLE_CLIENT_ID`. The account is then resolved
    by the same rules as `EditionTokenObtainPairSerializer` — per edition,
    falling back to the edition-less superadmin — matched first by the stored
    Google `sub`, then by email (linking the Google account to it), and
    otherwise created as a new reader in that edition with no usable password.
    Returns the same `{refresh, access}` pair as the password login."""

    credential = serializers.CharField(write_only=True, trim_whitespace=True)
    edition = serializers.ChoiceField(choices=Edition.choices, write_only=True)

    def validate(self, attrs):
        claims = self.verify_credential(attrs['credential'])
        edition = attrs['edition']
        user = self.resolve_user(claims, edition)
        if not user.is_active:
            raise AuthenticationFailed('This account is inactive.')

        refresh = EditionTokenObtainPairSerializer.get_token(user)
        return {'refresh': str(refresh), 'access': str(refresh.access_token)}

    @staticmethod
    def verify_credential(credential):
        if not settings.GOOGLE_CLIENT_ID:
            raise GoogleUnavailable('Google login is not enabled on this server.')
        try:
            claims = id_token.verify_oauth2_token(credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID)
        except TransportError:
            raise GoogleUnavailable('Could not reach Google to verify the sign-in. Please try again.')
        except (ValueError, GoogleAuthError):
            # Bad signature, expired, or issued for another client ID (audience).
            raise serializers.ValidationError({'credential': ['Invalid or expired Google sign-in token.']})

        if claims.get('iss') not in GOOGLE_ISSUERS:
            raise serializers.ValidationError({'credential': ['Google sign-in token has an unexpected issuer.']})
        if claims.get('email_verified') is not True or not claims.get('email') or not claims.get('sub'):
            raise serializers.ValidationError({'credential': ['This Google account does not have a verified email address.']})
        return claims

    def resolve_user(self, claims, edition):
        sub, email = claims['sub'], claims['email']
        superadmins = User.objects.filter(edition__isnull=True).filter(Q(is_superuser=True) | Q(role__name='superadmin'))

        user = (
            User.objects.filter(google_sub=sub, edition=edition).first()
            or superadmins.filter(google_sub=sub).first()
        )
        if user is not None:
            return user

        user = (
            User.objects.filter(email__iexact=email, edition=edition).first()
            or superadmins.filter(email__iexact=email).first()
        )
        if user is not None:
            if user.google_sub and user.google_sub != sub:
                raise serializers.ValidationError(
                    {'credential': ['This account is already linked to a different Google account.']},
                )
            user.google_sub = sub
            user.save(update_fields=['google_sub', 'updated_at'])
            return user

        reader_role, _ = Role.objects.get_or_create(name=Role.RoleName.READER)
        try:
            with transaction.atomic():
                # password=None gives the account an unusable password: it can
                # only sign in with Google until the user sets one.
                user = User.objects.create_user(
                    email=email, password=None, role=reader_role, edition=edition,
                    full_name=(claims.get('name') or '')[:150],
                )
                user.google_sub = sub
                user.save(update_fields=['google_sub', 'updated_at'])
        except IntegrityError:
            # A concurrent request for the same Google account created it first.
            user = User.objects.get(google_sub=sub, edition=edition)
        return user
