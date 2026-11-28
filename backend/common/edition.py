from rest_framework.exceptions import ValidationError

from .models import Edition


def require_edition(request):
    """`?edition=en|ne` is required on every edition-scoped list endpoint — the
    Next.js BFF always sends it (CLAUDE.md pasted-content Phase 4: content
    filtering enforced server-side, "not only in the UI"). 400s if it's
    missing or invalid."""
    edition = request.query_params.get('edition')
    if edition not in (Edition.EN, Edition.NE):
        raise ValidationError({'edition': ['This query parameter is required and must be "en" or "ne".']})
    return edition


def optional_edition(request):
    """Like `require_edition` but returns None instead of raising when the
    param is absent — for actions that stay backward-compatible until a later
    phase adds full per-action edition enforcement (e.g. reporter writes)."""
    edition = request.query_params.get('edition')
    return edition if edition in (Edition.EN, Edition.NE) else None
