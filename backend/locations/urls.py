from rest_framework.routers import DefaultRouter

from .views import DistrictViewSet, MunicipalityViewSet, ProvinceViewSet, WardViewSet

router = DefaultRouter()
router.register('provinces', ProvinceViewSet, basename='province')
router.register('districts', DistrictViewSet, basename='district')
router.register('municipalities', MunicipalityViewSet, basename='municipality')
router.register('wards', WardViewSet, basename='ward')

urlpatterns = router.urls
