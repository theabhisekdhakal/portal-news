from django.db.models import Count, Exists, OuterRef, Value
from django.http import Http404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response

from common.edition import optional_edition, require_edition
from common.permissions import IsSuperadmin, IsSuperadminOrReadOnly
from .models import MediaContent, PhotoOfTheDay
from .serializers import (
    MediaContentDetailSerializer, MediaContentListSerializer, PhotoCommentSerializer, PhotoOfTheDaySerializer,
)

# Reader-facing photo actions never see (or like/comment on) a photo before
# its `published_at`.
PHOTO_PUBLIC_ACTIONS = ('list', 'retrieve', 'today', 'like', 'comments')


class MediaContentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    filterset_fields = ['type']

    def get_queryset(self):
        edition = optional_edition(self.request)
        qs = MediaContent.objects.all()
        return qs.filter(edition=edition) if edition else qs

    def get_serializer_class(self):
        if self.action == 'list':
            return MediaContentListSerializer
        return MediaContentDetailSerializer

    def list(self, request, *args, **kwargs):
        require_edition(request)
        return super().list(request, *args, **kwargs)


class PhotoOfTheDayViewSet(viewsets.ModelViewSet):
    """`list` is the public archive (newest first), `today` the current photo.
    A photo stays hidden from readers until its `published_at` has passed.
    Publishing, editing and deleting is superadmin-only; `all` is the
    superadmin management list, scheduled photos included. Any logged-in
    reader can like (`like`) and comment on (`comments`) a published photo."""

    permission_classes = [IsSuperadminOrReadOnly]
    serializer_class = PhotoOfTheDaySerializer

    def get_queryset(self):
        user = self.request.user
        qs = PhotoOfTheDay.objects.annotate(
            like_count=Count('liked_by', distinct=True),
            comment_count=Count('comments', distinct=True),
            liked=Exists(PhotoOfTheDay.liked_by.through.objects.filter(
                photooftheday_id=OuterRef('pk'), user_id=user.pk,
            )) if user.is_authenticated else Value(False),
        ).order_by('-published_at')  # Meta.ordering doesn't survive the aggregate's GROUP BY
        if self.action in PHOTO_PUBLIC_ACTIONS:
            qs = qs.filter(published_at__lte=timezone.now())
        edition = optional_edition(self.request)
        return qs.filter(edition=edition) if edition else qs

    @action(detail=True, methods=['post', 'delete'], permission_classes=[IsAuthenticated])
    def like(self, request, pk=None):
        """POST likes the photo, DELETE takes the like back — both idempotent."""
        photo = self.get_object()
        if request.method == 'POST':
            photo.liked_by.add(request.user)
        else:
            photo.liked_by.remove(request.user)
        return Response({'liked': request.method == 'POST', 'like_count': photo.liked_by.count()})

    @action(detail=True, methods=['get', 'post'], permission_classes=[IsAuthenticatedOrReadOnly],
            serializer_class=PhotoCommentSerializer, pagination_class=None)
    def comments(self, request, pk=None):
        photo = self.get_object()
        if request.method == 'POST':
            serializer = PhotoCommentSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            serializer.save(photo=photo, user=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(PhotoCommentSerializer(photo.comments.select_related('user'), many=True).data)

    def list(self, request, *args, **kwargs):
        require_edition(request)
        return super().list(request, *args, **kwargs)

    @action(detail=False, url_path='all', permission_classes=[IsSuperadmin])
    def all_photos(self, request):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page is not None else queryset, many=True)
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)

    @action(detail=False)
    def today(self, request):
        """The most recently published photo, so the slot never goes blank on
        a day no new one was uploaded. 404 if none exist yet."""
        require_edition(request)
        photo = self.get_queryset().first()
        if photo is None:
            raise Http404('No photo of the day yet.')
        return Response(self.get_serializer(photo).data)
