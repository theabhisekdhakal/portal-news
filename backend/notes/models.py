from django.conf import settings
from django.db import models

from common.models import TimeStampedModel


class Note(TimeStampedModel):
    """A reader's private note ("My notes") — optionally pinned to a calendar
    day, Hamro Patro-style. Only ever visible to its owner."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notes')
    title = models.CharField(max_length=200, blank=True)
    body = models.TextField()
    # AD date; the frontend converts to/from BS for the calendar.
    date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ['-updated_at']
        indexes = [models.Index(fields=['user', 'date'])]

    def __str__(self):
        return self.title or self.body[:40]
