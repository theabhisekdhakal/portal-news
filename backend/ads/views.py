from django.db.models import F
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from common.edition import optional_edition, require_edition
from common.permissions import IsSuperadmin, IsSuperadminOrReadOnly
from .models import Advertisement
from .serializers import AdvertisementSerializer

# Reader-facing actions only ever see ads that are switched on and inside
# their date window; everything else is superadmin management and sees all.
PUBLIC_ACTIONS = ('list', 'retrieve', 'click')


class AdvertisementViewSet(viewsets.ModelViewSet):
    serializer_class = AdvertisementSerializer
    permission_classes = [IsSuperadminOrReadOnly]
    filterset_fields = ['slot']

    def get_queryset(self):
        qs = Advertisement.objects.all()
        if self.action in PUBLIC_ACTIONS:
            qs = qs.live()
        edition = optional_edition(self.request)
        return qs.filter(edition=edition) if edition else qs

    def list(self, request, *args, **kwargs):
        require_edition(request)
        return super().list(request, *args, **kwargs)

    @action(detail=False, url_path='all', permission_classes=[IsSuperadmin])
    def all_ads(self, request):
        """Superadmin management list — inactive and out-of-window ads included."""
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page is not None else queryset, many=True)
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[AllowAny])
    def click(self, request, pk=None):
        ad = self.get_object()
        Advertisement.objects.filter(pk=ad.pk).update(clicks=F('clicks') + 1)
        ad.refresh_from_db(fields=['clicks'])
        return Response({'clicks': ad.clicks})
