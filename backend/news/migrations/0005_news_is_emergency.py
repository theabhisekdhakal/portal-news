from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('news', '0004_news_breaking'),
    ]

    operations = [
        migrations.AddField(
            model_name='news',
            name='is_emergency',
            field=models.BooleanField(default=False),
        ),
    ]
