from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AdminUserViewSet,
    EditionTokenObtainPairView,
    GoogleLoginView,
    LogoutView,
    MeView,
    RegisterView,
    SuperadminTokenObtainPairView,
    TeamViewSet,
)

router = DefaultRouter()
router.register('accounts/users', AdminUserViewSet, basename='admin-user')
router.register('team', TeamViewSet, basename='team')

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/login/', EditionTokenObtainPairView.as_view(), name='auth-login'),
    path('auth/google/', GoogleLoginView.as_view(), name='auth-google'),
    path('auth/admin/login/', SuperadminTokenObtainPairView.as_view(), name='auth-admin-login'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='auth-refresh'),
    path('auth/logout/', LogoutView.as_view(), name='auth-logout'),
    path('me/', MeView.as_view(), name='me'),
] + router.urls
