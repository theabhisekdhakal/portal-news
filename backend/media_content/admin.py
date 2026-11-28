from django.contrib import admin

from .models import PhotoComment, PhotoOfTheDay


class SuperuserOnlyWritesAdmin(admin.ModelAdmin):
    """Publishing is superadmin-only (the API enforces it with
    IsSuperadminOrReadOnly) — other staff accounts can look but not change."""

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser


@admin.register(PhotoOfTheDay)
class PhotoOfTheDayAdmin(SuperuserOnlyWritesAdmin):
    list_display = ['published_at', 'edition', 'location']
    list_filter = ['edition']
    search_fields = ['location', 'location_np']
    date_hierarchy = 'published_at'
    exclude = ['liked_by']


@admin.register(PhotoComment)
class PhotoCommentAdmin(SuperuserOnlyWritesAdmin):
    """Photo comments go live immediately — delete abusive ones here."""

    list_display = ['created_at', 'user', 'photo', 'body']
    search_fields = ['body', 'user__email']
    readonly_fields = ['photo', 'user', 'body']

    def has_add_permission(self, request):
        return False
