from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve
from django.views.generic import RedirectView
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView

api_v1_patterns = [
    path('locations/', include('locations.urls')),
    path('', include('accounts.urls')),
    path('', include('news.urls')),
    path('', include('media_content.urls')),
    path('', include('calendar_app.urls')),
    path('', include('ads.urls')),
    path('', include('notifications.urls')),
    path('', include('feedback.urls')),
    path('', include('notes.urls')),
]

urlpatterns = [
    path('', RedirectView.as_view(url='/api/docs/', permanent=False)),
    path('admin/', admin.site.urls),
    path('api/v1/', include(api_v1_patterns)),
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
]

# Uploaded media (ad banners, covers, reporter photos) is served here in every
# environment, not only DEBUG: the Next.js image optimizer fetches images
# server-side from API_BASE_URL, which points straight at gunicorn, not at
# nginx — so without this, every next/image request 404s in production.
# Browsers still get /media/ from nginx's shared volume (nginx/nginx.conf).
urlpatterns += [
    re_path(rf'^{settings.MEDIA_URL.lstrip("/")}(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
]
