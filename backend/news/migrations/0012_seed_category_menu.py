from django.db import migrations

# The header menu the frontend used to hard-code (components/layout/sections.ts),
# in menu order. Politics is `rajniti` and Sports `khelkud` in the Nepali edition.
MAIN_SECTION_SLUGS = [
    'politics', 'rajniti', 'national', 'business', 'society', 'world',
    'sports', 'khelkud', 'entertainment', 'opinion', 'blog',
]


def seed(apps, schema_editor):
    Category = apps.get_model('news', 'Category')
    for order, slug in enumerate(MAIN_SECTION_SLUGS, start=1):
        Category.objects.filter(slug=slug).update(show_in_menu=True, menu_order=order)


class Migration(migrations.Migration):

    dependencies = [
        ('news', '0011_category_menu_order_category_show_in_menu'),
    ]

    operations = [
        migrations.RunPython(seed, migrations.RunPython.noop),
    ]
