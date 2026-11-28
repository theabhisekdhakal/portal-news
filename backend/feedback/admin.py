from django.contrib import admin

from .models import Enquiry, Feedback


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'name', 'email', 'edition']
    list_filter = ['edition']
    search_fields = ['name', 'email', 'message']
    readonly_fields = ['name', 'email', 'message', 'edition', 'created_at', 'updated_at']


@admin.register(Enquiry)
class EnquiryAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'name', 'email', 'subject', 'edition', 'is_read']
    list_filter = ['is_read', 'edition']
    search_fields = ['name', 'email', 'subject', 'message']
    readonly_fields = ['name', 'email', 'phone', 'subject', 'message', 'edition', 'created_at', 'updated_at']
