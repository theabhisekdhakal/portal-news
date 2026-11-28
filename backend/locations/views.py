from rest_framework import viewsets
from rest_framework.permissions import AllowAny

from .models import District, Municipality, Province, Ward
from .serializers import DistrictSerializer, MunicipalitySerializer, ProvinceSerializer, WardSerializer


class ProvinceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Province.objects.all()
    serializer_class = ProvinceSerializer
    permission_classes = [AllowAny]


class DistrictViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = District.objects.select_related('province').all()
    serializer_class = DistrictSerializer
    permission_classes = [AllowAny]
    filterset_fields = ['province']


class MunicipalityViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Municipality.objects.select_related('district').all()
    serializer_class = MunicipalitySerializer
    permission_classes = [AllowAny]
    filterset_fields = ['district']


class WardViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Ward.objects.select_related('municipality').all()
    serializer_class = WardSerializer
    permission_classes = [AllowAny]
    filterset_fields = ['municipality']
