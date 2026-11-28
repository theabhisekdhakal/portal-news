from django.contrib import admin

from .models import Note


@admin.register(Note)
class NoteAdmin(admin.ModelAdmin):
    list_display = ['__str__', 'user', 'date', 'updated_at']
    list_filter = ['date']
    search_fields = ['title', 'user__email']
