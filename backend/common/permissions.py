from rest_framework import permissions

from accounts.models import ReporterProfile


def _role(user):
    return getattr(getattr(user, 'role', None), 'name', None)


class IsSuperadmin(permissions.BasePermission):
    """Full control — superadmin only."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and (request.user.is_superuser or _role(request.user) == 'superadmin'))


class IsSuperadminOrReadOnly(permissions.BasePermission):
    """Safe methods for everyone; writes require the superadmin role."""

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return IsSuperadmin().has_permission(request, view)


class IsReporter(permissions.BasePermission):
    """Reporter or superadmin — for the reporter dashboard's own read endpoints."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return request.user.is_superuser or _role(request.user) in ('reporter', 'superadmin')


class IsDistrictReporter(permissions.BasePermission):
    """District- or national-level reporter (`ReporterProfile.REVIEWER_LEVELS`)
    or superadmin — the only roles that review a ward reporter's submissions.
    An international reporter only writes; the superadmin reviews their work.
    Which articles they may review is narrowed further by
    news/selectors.py::review_queue."""

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.is_superuser or _role(user) == 'superadmin':
            return True
        profile = getattr(user, 'reporter_profile', None)
        return _role(user) == 'reporter' and getattr(profile, 'level', None) in ReporterProfile.REVIEWER_LEVELS


class IsReporterOrReadOnly(permissions.BasePermission):
    """Safe methods for everyone; writes require reporter or superadmin role."""

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        if not (request.user and request.user.is_authenticated):
            return False
        return request.user.is_superuser or _role(request.user) in ('reporter', 'superadmin')


class MatchesEdition(permissions.BasePermission):
    """The authenticated user's JWT `edition` claim (see
    accounts/serializers.py::EditionTokenObtainPairSerializer) must match the
    request's own `?edition=` query param — defense in depth alongside the
    queryset-level edition filtering (news/views.py etc.), so a token issued
    for one edition can't be replayed against the other's write endpoints
    even via a direct API call, not just through the UI. Superadmin bypasses
    (its token carries no edition claim at all). Not yet applied to any
    viewset — reporter/district-reporter write permissions get this in
    CLAUDE.md pasted-content Phase 5."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return True  # an unauthenticated request is for another permission class to reject
        if request.user.is_superuser or _role(request.user) == 'superadmin':
            return True
        token_edition = request.auth.get('edition') if request.auth else None
        edition_param = request.query_params.get('edition')
        if token_edition and edition_param and token_edition != edition_param:
            return False
        return True


class IsOwnerOrReadOnly(permissions.BasePermission):
    """Safe methods for everyone; writes only for the object's owner or a superadmin.

    Looks for an `author`, `user`, or `owner` attribute on the object, in that order.
    """

    owner_fields = ('author', 'user', 'owner')

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if not (request.user and request.user.is_authenticated):
            return False
        if request.user.is_superuser or _role(request.user) == 'superadmin':
            return True
        for field in self.owner_fields:
            if hasattr(obj, field):
                return getattr(obj, field) == request.user
        return False
