from drf_spectacular.utils import OpenApiResponse, extend_schema, inline_serializer
from django.db.models import Case, IntegerField, Q, Value, When
from rest_framework import generics, mixins, permissions, serializers, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from common.edition import require_edition
from common.permissions import IsSuperadmin
from .models import ReporterProfile, User
from .serializers import (
    AdminReporterCreateSerializer,
    AdminUserUpdateSerializer,
    EditionTokenObtainPairSerializer,
    GoogleLoginSerializer,
    MeUpdateSerializer,
    RegisterSerializer,
    SuperadminTokenObtainPairSerializer,
    TeamMemberSerializer,
    UserSerializer,
)


class EditionTokenObtainPairView(TokenObtainPairView):
    serializer_class = EditionTokenObtainPairSerializer


class SuperadminTokenObtainPairView(TokenObtainPairView):
    serializer_class = SuperadminTokenObtainPairSerializer


TOKEN_PAIR_SCHEMA = inline_serializer(
    'TokenPair', {'refresh': serializers.CharField(), 'access': serializers.CharField()},
)


class GoogleLoginView(generics.GenericAPIView):
    """POST `{credential, edition}` — `credential` is the Google ID token from
    Google Identity Services. Answers exactly like `auth/login/`."""

    serializer_class = GoogleLoginSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    @extend_schema(
        summary='Continue with Google',
        responses={
            200: TOKEN_PAIR_SCHEMA,
            400: OpenApiResponse(description='Invalid, expired or wrong-audience token; unverified email.'),
            401: OpenApiResponse(description='Account is inactive.'),
            503: OpenApiResponse(description='Google login disabled (GOOGLE_CLIENT_ID unset) or Google unreachable.'),
        },
    )
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)

    def get_authenticate_header(self, request):
        # Same as simplejwt's TokenViewBase, so an inactive account gets the
        # 401 (not DRF's 403) that `auth/login/` gives it.
        return TokenObtainPairView().get_authenticate_header(request)


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        headers = self.get_success_headers(serializer.data)
        # Issue tokens immediately so a mobile client can go straight from
        # signup into an authenticated session without a second login call.
        refresh = RefreshToken.for_user(user)
        refresh['edition'] = user.edition
        data = {
            'user': UserSerializer(user, context={'request': request}).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        }
        return Response(data, status=status.HTTP_201_CREATED, headers=headers)


class LogoutView(APIView):
    """Blacklists the given refresh token — call on sign-out so a stolen/old
    token on a device can't be replayed to mint new access tokens."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response({'refresh': ['This field is required.']}, status=status.HTTP_400_BAD_REQUEST)
        try:
            RefreshToken(refresh_token).blacklist()
        except TokenError:
            return Response({'refresh': ['Invalid or already-blacklisted token.']}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'detail': 'Successfully logged out.'}, status=status.HTTP_200_OK)


class MeView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user

    def get_serializer_class(self):
        if self.request.method in ('PATCH', 'PUT'):
            return MeUpdateSerializer
        return UserSerializer


class AdminUserViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
    mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet,
):
    """Superadmin user directory — every account across both editions, plus
    role / active-state / reporter-level changes. Create makes reporter
    (ward/district) accounts, which only a superadmin can do; readers sign
    themselves up via auth/register/. Delete removes an account outright
    (with its comments, notifications and reporter profile), but is refused
    for the caller's own account and for anyone who has written articles —
    News.author cascades, so deleting them would silently delete their
    articles too; deactivate those accounts instead."""

    queryset = User.objects.select_related('role', 'reporter_profile').order_by('-date_joined')
    permission_classes = [IsSuperadmin]
    filterset_fields = ['edition', 'role__name', 'is_active']
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_serializer_class(self):
        if self.action == 'partial_update':
            return AdminUserUpdateSerializer
        if self.action == 'create':
            return AdminReporterCreateSerializer
        return UserSerializer

    def destroy(self, request, *args, **kwargs):
        user = self.get_object()
        if user.pk == request.user.pk:
            return Response({'detail': 'You cannot delete your own account.'}, status=status.HTTP_400_BAD_REQUEST)
        article_count = user.articles.count()
        if article_count:
            return Response(
                {'detail': f'This account has written {article_count} article(s); deleting it would delete them too. Deactivate it instead.'},
                status=status.HTTP_409_CONFLICT,
            )
        user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class TeamViewSet(viewsets.ReadOnlyModelViewSet):
    """Public "Our teams" roster: the edition's active reporters, as set up by
    the superadmin (name, designation, photo on ReporterProfile; the bio is
    written by the reporter or the superadmin). Ordered most senior level
    first so clients can lay it out as an org chart.

    The top of the chart is the Editor-in-Chief: a reporter of the edition
    whose designation names them so, else (when there isn't one) the
    superadmin, who has no edition and so stands in for both. Flagged by
    `is_editor_in_chief` and listed first. `?edition=en|ne` is required on
    both list and detail."""

    serializer_class = TeamMemberSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    LEVEL_ORDER = [
        ReporterProfile.Level.NATIONAL, ReporterProfile.Level.INTERNATIONAL,
        ReporterProfile.Level.DISTRICT, ReporterProfile.Level.WARD,
    ]
    CHIEF_DESIGNATION_REGEX = r'^\s*(editor[- ]in[- ]chief|chief[- ]editor)\s*$'

    def _reporters(self, edition):
        return User.objects.select_related('reporter_profile').filter(
            is_active=True, role__name='reporter', reporter_profile__isnull=False, edition=edition,
        )

    def _editor_in_chief(self, edition):
        """The edition's Editor-in-Chief, or the superadmin standing in."""
        if not hasattr(self, '_chief'):
            chief = (
                self._reporters(edition)
                .filter(reporter_profile__designation__iregex=self.CHIEF_DESIGNATION_REGEX)
                .order_by('date_joined').first()
            )
            if chief is None:
                admins = User.objects.select_related('reporter_profile').filter(
                    Q(role__name='superadmin') | Q(is_superuser=True), is_active=True,
                )
                # Prefer a superadmin with a name to show; the oldest account wins.
                chief = admins.exclude(full_name='').order_by('date_joined').first() or admins.order_by('date_joined').first()
            self._chief = chief
        return self._chief

    def get_queryset(self):
        edition = require_edition(self.request)
        chief = self._editor_in_chief(edition)
        rank = Case(
            *([When(pk=chief.pk, then=Value(-1))] if chief else []),
            *[When(reporter_profile__level=level, then=Value(i)) for i, level in enumerate(self.LEVEL_ORDER)],
            default=Value(len(self.LEVEL_ORDER)), output_field=IntegerField(),
        )
        members = Q(pk__in=self._reporters(edition).values('pk'))
        if chief:
            members |= Q(pk=chief.pk)
        return (
            User.objects.select_related('reporter_profile').filter(members)
            .annotate(level_rank=rank)
            .order_by('level_rank', 'date_joined')
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        chief = self._editor_in_chief(require_edition(self.request))
        context['editor_in_chief_id'] = chief.pk if chief else None
        return context
