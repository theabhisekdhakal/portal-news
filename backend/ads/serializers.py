from rest_framework import serializers

from .models import Advertisement


class AdvertisementSerializer(serializers.ModelSerializer):
    # Scheduled / running / ended / paused — the same rule the public ad
    # endpoints filter by (Advertisement.display_status / .live()).
    display_status = serializers.SerializerMethodField()

    class Meta:
        model = Advertisement
        fields = [
            'id', 'ward', 'edition', 'slot', 'image', 'width', 'height', 'link_url', 'advertiser',
            'is_active', 'start_date', 'end_date', 'impressions', 'clicks', 'display_status',
        ]
        read_only_fields = ['impressions', 'clicks']

    def get_display_status(self, ad):
        return ad.display_status()

    def validate(self, attrs):
        # Width and height only make sense together (they fix the aspect ratio).
        width = attrs.get('width', getattr(self.instance, 'width', None))
        height = attrs.get('height', getattr(self.instance, 'height', None))
        if (width is None) != (height is None):
            raise serializers.ValidationError({'height' if width else 'width': ['Set both width and height, or neither.']})
        return attrs
