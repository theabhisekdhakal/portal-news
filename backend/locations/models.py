from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from common.models import TimeStampedModel


# Upper bound on wards per municipality. The real maximum today is 33
# (Pokhara); 36 leaves headroom for a future restructuring.
MAX_WARDS = 36


class Province(TimeStampedModel):
    name = models.CharField(max_length=100)
    name_np = models.CharField(max_length=100, blank=True)
    code = models.CharField(max_length=10, unique=True)

    class Meta:
        ordering = ['code']
        indexes = [models.Index(fields=['code'])]

    def __str__(self):
        return self.name


class District(TimeStampedModel):
    province = models.ForeignKey(Province, on_delete=models.CASCADE, related_name='districts')
    name = models.CharField(max_length=100)
    name_np = models.CharField(max_length=100, blank=True)
    code = models.CharField(max_length=10, unique=True)

    class Meta:
        ordering = ['name']
        verbose_name_plural = 'districts'
        indexes = [models.Index(fields=['code'])]

    def __str__(self):
        return self.name


class Municipality(TimeStampedModel):
    class MunicipalityType(models.TextChoices):
        METROPOLITAN = 'metropolitan', 'Metropolitan City'
        SUB_METROPOLITAN = 'sub_metropolitan', 'Sub-Metropolitan City'
        MUNICIPALITY = 'municipality', 'Municipality'
        RURAL_MUNICIPALITY = 'rural_municipality', 'Rural Municipality'

    district = models.ForeignKey(District, on_delete=models.CASCADE, related_name='municipalities')
    name = models.CharField(max_length=100)
    name_np = models.CharField(max_length=100, blank=True)
    code = models.CharField(max_length=10, unique=True, blank=True, null=True, help_text='Official local-level code, e.g. MoFAGA muni_code.')
    type = models.CharField(max_length=20, choices=MunicipalityType.choices, default=MunicipalityType.MUNICIPALITY)
    total_wards = models.PositiveIntegerField(default=0, validators=[MaxValueValidator(MAX_WARDS)])

    class Meta:
        ordering = ['name']
        verbose_name_plural = 'municipalities'
        indexes = [models.Index(fields=['type']), models.Index(fields=['code'])]

    def __str__(self):
        return self.name


class Ward(TimeStampedModel):
    municipality = models.ForeignKey(Municipality, on_delete=models.CASCADE, related_name='wards')
    ward_number = models.PositiveIntegerField(validators=[MinValueValidator(1), MaxValueValidator(MAX_WARDS)])

    class Meta:
        ordering = ['municipality', 'ward_number']
        unique_together = ('municipality', 'ward_number')
        indexes = [models.Index(fields=['municipality', 'ward_number'])]

    def __str__(self):
        return f'{self.municipality.name} - Ward {self.ward_number}'
