from rest_framework import serializers

from news.serializers import AuthorSummarySerializer
from .models import MediaContent, PhotoComment, PhotoOfTheDay


class MediaContentListSerializer(serializers.ModelSerializer):
    class Meta:
        model = MediaContent
        fields = ['id', 'type', 'title', 'title_np', 'edition', 'thumbnail', 'duration', 'published_at']


class MediaContentDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = MediaContent
        fields = [
            'id', 'type', 'title', 'title_np', 'edition', 'file_url', 'stream_url',
            'duration', 'thumbnail', 'published_at', 'created_at', 'updated_at',
        ]


class PhotoOfTheDaySerializer(serializers.ModelSerializer):
    # Annotated by PhotoOfTheDayViewSet.get_queryset().
    like_count = serializers.IntegerField(read_only=True)
    comment_count = serializers.IntegerField(read_only=True)
    liked = serializers.BooleanField(read_only=True)

    class Meta:
        model = PhotoOfTheDay
        fields = [
            'id', 'edition', 'image', 'location', 'location_np', 'published_at',
            'like_count', 'comment_count', 'liked',
        ]


class PhotoCommentSerializer(serializers.ModelSerializer):
    user = AuthorSummarySerializer(read_only=True)

    class Meta:
        model = PhotoComment
        fields = ['id', 'photo', 'user', 'body', 'created_at']
        read_only_fields = ['photo']
