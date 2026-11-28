from django.conf import settings
from django.db import models
from django.utils import timezone

from common.models import Edition, TimeStampedModel


class MediaContent(TimeStampedModel):
    class ContentType(models.TextChoices):
        PODCAST = 'podcast', 'Podcast'
        RADIO = 'radio', 'Radio'
        TV = 'tv', 'TV'
        VIDEO = 'video', 'Video'

    type = models.CharField(max_length=20, choices=ContentType.choices)
    edition = models.CharField(max_length=2, choices=Edition.choices, default=Edition.EN)
    title = models.CharField(max_length=255)
    title_np = models.CharField(max_length=255, blank=True)
    file_url = models.URLField(blank=True)
    stream_url = models.URLField(blank=True)
    duration = models.PositiveIntegerField(help_text='Duration in seconds', null=True, blank=True)
    thumbnail = models.ImageField(upload_to='media_content/thumbnails/', blank=True, null=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-published_at']
        indexes = [models.Index(fields=['type']), models.Index(fields=['edition'])]

    def __str__(self):
        return self.title


class PhotoOfTheDay(TimeStampedModel):
    """A featured photograph — just the image, where it was taken and when it
    went up; no title or caption. Published by a superadmin only. The newest one
    whose `published_at` has passed is the current photo of the day, so a
    future `published_at` schedules it. Readers can like and comment on it."""

    edition = models.CharField(max_length=2, choices=Edition.choices, default=Edition.EN)
    image = models.ImageField(upload_to='media_content/photo_of_the_day/')
    location = models.CharField(max_length=150)
    location_np = models.CharField(max_length=150, blank=True)
    published_at = models.DateTimeField(default=timezone.now)
    liked_by = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name='liked_photos', blank=True)

    class Meta:
        ordering = ['-published_at']
        verbose_name = 'photo of the day'
        verbose_name_plural = 'photos of the day'
        indexes = [models.Index(fields=['edition', '-published_at'])]

    def __str__(self):
        return f'{self.published_at:%Y-%m-%d} — {self.location}'


class PhotoComment(TimeStampedModel):
    """A reader's comment on a photo of the day. Goes live immediately (unlike
    article comments, there's no review queue); a superadmin can delete one
    from the Django admin."""

    photo = models.ForeignKey(PhotoOfTheDay, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='photo_comments')
    body = models.TextField()

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Comment by {self.user} on photo {self.photo_id}'
