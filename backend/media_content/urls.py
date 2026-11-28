from rest_framework.routers import DefaultRouter

from .views import MediaContentViewSet, PhotoOfTheDayViewSet

router = DefaultRouter()
router.register('media', MediaContentViewSet, basename='media')
router.register('photo-of-the-day', PhotoOfTheDayViewSet, basename='photo-of-the-day')

urlpatterns = router.urls
