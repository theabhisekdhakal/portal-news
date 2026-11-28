from django.conf import settings
from django.db import models

from common.models import Edition, TimeStampedModel


class Notification(TimeStampedModel):
    class NotificationType(models.TextChoices):
        NEWS = 'news', 'News'
        COMMENT = 'comment', 'Comment'
        SYSTEM = 'system', 'System'
        AD = 'ad', 'Advertisement'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    edition = models.CharField(max_length=2, choices=Edition.choices, default=Edition.EN)
    title = models.CharField(max_length=255)
    message = models.TextField()
    type = models.CharField(max_length=20, choices=NotificationType.choices, default=NotificationType.SYSTEM)
    is_read = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['is_read']), models.Index(fields=['edition'])]

    def __str__(self):
        return self.title
