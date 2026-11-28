from django.db import models


class Edition(models.TextChoices):
    """The two independently-run editions of the portal — Nepali (primary) and
    English. Shared by every app that owns per-edition content (accounts, news,
    media_content, ads, notifications); `locations` stays edition-agnostic
    (it's shared Nepal geography reference data, not content)."""

    EN = 'en', 'English'
    NE = 'ne', 'Nepali'


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True
