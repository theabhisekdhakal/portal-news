from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from common.models import Edition, TimeStampedModel
from locations.models import Ward


def ad_today():
    """The date an ad's start/end window is checked against — the server's
    own timezone (settings.TIME_ZONE), for both the public filter and the
    admin status label, so they can never disagree."""
    return timezone.localdate()


class AdvertisementQuerySet(models.QuerySet):
    def live(self, today=None):
        """Ads a reader sees: exactly the ones `display_status` calls RUNNING."""
        today = today or ad_today()
        return self.filter(is_active=True, start_date__lte=today, end_date__gte=today)


class Advertisement(TimeStampedModel):
    class Slot(models.TextChoices):
        HOME_TOP = 'home_top', 'Home Top'
        HOME_SIDE = 'home_side', 'Home Side'
        ARTICLE_INLINE = 'article_inline', 'Article Inline'
        ARTICLE_BOTTOM = 'article_bottom', 'Article Bottom'

    class DisplayStatus(models.TextChoices):
        SCHEDULED = 'scheduled', 'Scheduled'
        RUNNING = 'running', 'Running'
        ENDED = 'ended', 'Ended'
        PAUSED = 'paused', 'Paused'

    ward = models.ForeignKey(Ward, on_delete=models.SET_NULL, null=True, blank=True, related_name='advertisements')
    edition = models.CharField(max_length=2, choices=Edition.choices, default=Edition.EN)
    slot = models.CharField(max_length=30, choices=Slot.choices)
    image = models.ImageField(upload_to='ads/')
    # Display size in CSS pixels, chosen by the superadmin. Both blank = the
    # banner fills its slot's default box; set = rendered at this size (and
    # scaled down proportionally on narrower screens).
    width = models.PositiveIntegerField(
        null=True, blank=True, validators=[MinValueValidator(50), MaxValueValidator(2000)],
    )
    height = models.PositiveIntegerField(
        null=True, blank=True, validators=[MinValueValidator(50), MaxValueValidator(1000)],
    )
    link_url = models.URLField()
    advertiser = models.CharField(max_length=150)
    is_active = models.BooleanField(default=True)
    start_date = models.DateField()
    end_date = models.DateField()
    impressions = models.PositiveIntegerField(default=0)
    clicks = models.PositiveIntegerField(default=0)

    objects = AdvertisementQuerySet.as_manager()

    class Meta:
        ordering = ['-start_date']
        indexes = [
            models.Index(fields=['slot']),
            models.Index(fields=['is_active']),
            models.Index(fields=['edition']),
        ]

    def __str__(self):
        return f'{self.advertiser} - {self.slot}'

    def display_status(self, today=None):
        """Where the ad stands for an admin, by the same rule as `live()`.
        Ended wins over Paused: switching an expired ad back on wouldn't
        bring it back, so "Paused" would suggest the wrong fix."""
        today = today or ad_today()
        if self.end_date < today:
            return self.DisplayStatus.ENDED
        if not self.is_active:
            return self.DisplayStatus.PAUSED
        if self.start_date > today:
            return self.DisplayStatus.SCHEDULED
        return self.DisplayStatus.RUNNING
