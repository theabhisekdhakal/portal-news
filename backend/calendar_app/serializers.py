from rest_framework import serializers

from .models import CalendarDay, Rashifal


class CalendarDaySerializer(serializers.ModelSerializer):
    class Meta:
        model = CalendarDay
        fields = ['id', 'bs_date', 'ad_date', 'tithi', 'event', 'is_holiday']


class RashifalSerializer(serializers.ModelSerializer):
    class Meta:
        model = Rashifal
        fields = ['id', 'sign', 'period', 'date', 'prediction_np', 'prediction_en', 'source']
