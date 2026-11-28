from rest_framework import serializers

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'title', 'message', 'type', 'edition', 'is_read', 'created_at']
        read_only_fields = ['title', 'message', 'type', 'edition', 'created_at']
