from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import CalendarDayDetailView, CalendarDayListView, RashifalViewSet

router = DefaultRouter()
router.register('rashifal', RashifalViewSet, basename='rashifal')

urlpatterns = router.urls + [
    path('calendar/', CalendarDayListView.as_view(), name='calendar-day-list'),
    path('calendar/<str:bs_date>/', CalendarDayDetailView.as_view(), name='calendar-day-detail'),
]
