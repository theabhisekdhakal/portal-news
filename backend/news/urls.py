from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import CategoryViewSet, CommentModerationViewSet, NewsCommentListCreateView, NewsViewSet, TagViewSet

router = DefaultRouter()
router.register('news', NewsViewSet, basename='news')
router.register('categories', CategoryViewSet, basename='category')
router.register('tags', TagViewSet, basename='tag')
router.register('comments', CommentModerationViewSet, basename='comment')

urlpatterns = router.urls + [
    path('news/<slug:slug>/comments/', NewsCommentListCreateView.as_view(), name='news-comments'),
]
