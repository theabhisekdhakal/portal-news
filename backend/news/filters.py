from django.db.models import Q
from django_filters import rest_framework as filters

from .models import News


class NewsFilter(filters.FilterSet):
    # A parent category (e.g. "Opinion") holds no articles itself — its pieces
    # are filed under its children — so `?category=<parent>` includes them.
    category = filters.NumberFilter(method='filter_category')

    class Meta:
        model = News
        fields = ['category', 'scope_level', 'status']

    def filter_category(self, queryset, name, value):
        return queryset.filter(Q(category_id=value) | Q(category__parent_id=value))
