from rest_framework import serializers

from .models import CompanyDetails, Enquiry, Feedback


class FeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = ['id', 'name', 'email', 'message', 'edition', 'created_at']
        read_only_fields = ['created_at']


class EnquirySerializer(serializers.ModelSerializer):
    """Public `contact/` create, and the superadmin's `enquiries/` inbox. The
    sender can't set `is_read`; the superadmin can only change `is_read` (the
    message itself stays exactly as the reader sent it)."""

    class Meta:
        model = Enquiry
        fields = ['id', 'name', 'email', 'phone', 'subject', 'message', 'edition', 'is_read', 'created_at']
        read_only_fields = ['is_read', 'created_at']


class EnquiryAdminSerializer(EnquirySerializer):
    class Meta(EnquirySerializer.Meta):
        read_only_fields = ['name', 'email', 'phone', 'subject', 'message', 'edition', 'created_at']


class CompanyDetailsSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyDetails
        fields = [
            'name', 'name_np', 'phone', 'email', 'address', 'address_np', 'location', 'location_np',
            'logo', 'logo_dark', 'tagline', 'tagline_np', 'facebook_url', 'instagram_url', 'twitter_url',
        ]
