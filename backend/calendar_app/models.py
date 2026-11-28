from django.db import models

from common.models import TimeStampedModel


class CalendarDay(TimeStampedModel):
    bs_date = models.CharField(max_length=20, unique=True, help_text='Bikram Sambat date, e.g. 2082-05-18')
    ad_date = models.DateField()
    tithi = models.CharField(max_length=100, blank=True)
    event = models.CharField(max_length=255, blank=True)
    is_holiday = models.BooleanField(default=False)

    class Meta:
        ordering = ['ad_date']
        verbose_name_plural = 'calendar days'
        indexes = [models.Index(fields=['bs_date'])]

    def __str__(self):
        return self.bs_date


class Rashifal(TimeStampedModel):
    class Sign(models.TextChoices):
        MESH = 'mesh', 'Mesh (Aries)'
        BRISH = 'brish', 'Brish (Taurus)'
        MITHUN = 'mithun', 'Mithun (Gemini)'
        KARKAT = 'karkat', 'Karkat (Cancer)'
        SIMHA = 'simha', 'Simha (Leo)'
        KANYA = 'kanya', 'Kanya (Virgo)'
        TULA = 'tula', 'Tula (Libra)'
        BRISCHIK = 'brischik', 'Brischik (Scorpio)'
        DHANU = 'dhanu', 'Dhanu (Sagittarius)'
        MAKAR = 'makar', 'Makar (Capricorn)'
        KUMBHA = 'kumbha', 'Kumbha (Aquarius)'
        MEEN = 'meen', 'Meen (Pisces)'

    class Period(models.TextChoices):
        DAILY = 'daily', 'Daily'
        WEEKLY = 'weekly', 'Weekly'
        MONTHLY = 'monthly', 'Monthly'

    class Source(models.TextChoices):
        FREE_HOROSCOPE_API = 'freehoroscopeapi', 'freehoroscopeapi.com'
        API_NINJAS = 'api_ninjas', 'API Ninjas (fallback)'
        GENERATOR = 'generator', 'Template generator'

    sign = models.CharField(max_length=20, choices=Sign.choices)
    period = models.CharField(max_length=20, choices=Period.choices, default=Period.DAILY)
    date = models.DateField()
    prediction_np = models.TextField()
    prediction_en = models.TextField(blank=True)
    source = models.CharField(
        max_length=20, choices=Source.choices, default=Source.GENERATOR,
        help_text='Where prediction_en came from — see calendar_app/services.py.',
    )

    class Meta:
        ordering = ['-date', 'sign']
        unique_together = ('sign', 'period', 'date')
        indexes = [
            models.Index(fields=['sign']),
            models.Index(fields=['date']),
        ]

    def __str__(self):
        return f'{self.get_sign_display()} - {self.date} ({self.period})'
