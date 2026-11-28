from django.core.management.base import BaseCommand
from django.db import transaction

from common.models import Edition
from news.models import Category

# Reference data, not sample data: the frontend picks home-page sections and
# the header nav by these slugs ('editorial', 'opinion', 'blog', 'society',
# 'sports', ...), so every environment needs them. docker-entrypoint.sh runs
# this on every container boot, which is why it must stay idempotent and must
# never touch users (dev accounts live in accounts' seed_editions).
#
# New categories use the same English slug in both editions. The original
# Nepali 'rajniti'/'khelkud' rows predate that and are kept so existing
# article URLs don't break.
CATEGORIES = {
    Edition.EN: [
        ('politics', 'Politics', 'राजनीति'),
        ('sports', 'Sports', 'खेलकुद'),
        ('national', 'National', 'राष्ट्रिय'),
        ('business', 'Business', 'अर्थ'),
        ('society', 'Society', 'समाज'),
        ('technology', 'Technology', 'प्रविधि'),
        ('world', 'World', 'विश्व'),
        ('entertainment', 'Entertainment', 'मनोरञ्जन'),
        ('health', 'Health', 'स्वास्थ्य'),
        ('education', 'Education', 'शिक्षा'),
        ('editorial', 'Editorial', 'सम्पादकीय'),
        ('opinion', 'Opinion', 'विचार'),
        ('blog', 'Blog', 'ब्लग'),
    ],
    Edition.NE: [
        ('rajniti', 'राजनीति', 'राजनीति'),
        ('khelkud', 'खेलकुद', 'खेलकुद'),
        ('national', 'राष्ट्रिय', 'राष्ट्रिय'),
        ('business', 'अर्थ', 'अर्थ'),
        ('society', 'समाज', 'समाज'),
        ('technology', 'प्रविधि', 'प्रविधि'),
        ('world', 'विश्व', 'विश्व'),
        ('entertainment', 'मनोरञ्जन', 'मनोरञ्जन'),
        ('health', 'स्वास्थ्य', 'स्वास्थ्य'),
        ('education', 'शिक्षा', 'शिक्षा'),
        ('editorial', 'सम्पादकीय', 'सम्पादकीय'),
        ('opinion', 'विचार', 'विचार'),
        ('blog', 'ब्लग', 'ब्लग'),
    ],
}


def seed_categories(edition):
    """get_or_create, not update_or_create: a superadmin may have renamed a
    category on the live site, and a container restart must not undo that."""
    rows = {}
    for slug, name, name_np in CATEGORIES[edition]:
        category, _ = Category.objects.get_or_create(
            slug=slug, edition=edition,
            defaults={'name': name, 'name_np': name_np},
        )
        rows[slug] = category
    return rows


class Command(BaseCommand):
    help = (
        'Create the standard news categories for both editions. Safe to re-run — '
        'existing categories (matched by slug + edition) are left untouched.'
    )

    @transaction.atomic
    def handle(self, *args, **options):
        for edition in (Edition.EN, Edition.NE):
            rows = seed_categories(edition)
            self.stdout.write(f'  {edition} categories: {len(rows)}')
        self.stdout.write(self.style.SUCCESS('Category seed complete.'))
