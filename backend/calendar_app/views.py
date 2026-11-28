from datetime import date, timedelta

from rest_framework import generics, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny

from .models import CalendarDay, Rashifal
from .serializers import CalendarDaySerializer, RashifalSerializer
from .services import ensure_rashifal_for_date, refresh_in_background

# A month grid is at most 32 days; this leaves room for one that spills into
# its neighbours without letting a caller pull the whole table.
MAX_RANGE_DAYS = 62


def _parse_date(request, name):
    try:
        return date.fromisoformat(request.query_params.get(name, ''))
    except ValueError:
        raise ValidationError({name: ['This query parameter is required, as an ISO date (YYYY-MM-DD).']})


class CalendarDayListView(generics.ListAPIView):
    """`GET /calendar/?from=<ad_date>&to=<ad_date>` — every day with a row in
    the (inclusive) Gregorian range, so a month grid is one request instead of
    one per day. Unpaginated: the range itself bounds the result."""

    serializer_class = CalendarDaySerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return CalendarDay.objects.none()
        start, end = _parse_date(self.request, 'from'), _parse_date(self.request, 'to')
        if end < start or end - start > timedelta(days=MAX_RANGE_DAYS):
            raise ValidationError({'to': [f'Must be on or after "from", and at most {MAX_RANGE_DAYS} days later.']})
        return CalendarDay.objects.filter(ad_date__range=(start, end))


class CalendarDayDetailView(generics.RetrieveAPIView):
    queryset = CalendarDay.objects.all()
    serializer_class = CalendarDaySerializer
    permission_classes = [AllowAny]
    lookup_field = 'bs_date'
    lookup_url_kwarg = 'bs_date'


class RashifalViewSet(viewsets.ReadOnlyModelViewSet):
    """Horoscope readings. `?date=` is the Nepal-local day; with `?period=` and
    optionally `?sign=` it narrows to the 12 (or 1) readings a page shows.

    Today's readings always exist: anything missing is filled in from the
    template generator before answering, and a live-API refresh for the
    English text is started in the background (see calendar_app/services.py).
    Other dates return whatever was saved for them."""

    queryset = Rashifal.objects.all()
    serializer_class = RashifalSerializer
    permission_classes = [AllowAny]
    filterset_fields = ['sign', 'period', 'date']

    def get_queryset(self):
        if not getattr(self, 'swagger_fake_view', False):
            ensure_rashifal_for_date()
            refresh_in_background()
        return super().get_queryset()
