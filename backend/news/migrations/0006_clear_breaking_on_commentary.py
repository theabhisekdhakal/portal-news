from django.db import migrations

# Frozen copy of models.NEVER_BREAKING_CATEGORY_SLUGS — a migration must not
# change meaning if that list is edited later.
NEVER_BREAKING_CATEGORY_SLUGS = ['blog', 'opinion', 'editorial']


def clear_breaking(apps, schema_editor):
    """Blog/Opinion/Editorial posts saved as breaking before that was refused:
    take them off the breaking bar and back into their own section. They went
    live without review, so they're kept as emergency posts — the same thing
    serializers.py now turns such a request into."""
    News = apps.get_model('news', 'News')
    News.objects.filter(category__slug__in=NEVER_BREAKING_CATEGORY_SLUGS, is_breaking=True).update(
        is_breaking=False, breaking_at=None, is_emergency=True,
    )


class Migration(migrations.Migration):

    dependencies = [
        ('news', '0005_news_is_emergency'),
    ]

    operations = [
        migrations.RunPython(clear_breaking, migrations.RunPython.noop),
    ]
