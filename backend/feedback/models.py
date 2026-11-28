from django.db import models

from common.models import Edition, TimeStampedModel


class Feedback(TimeStampedModel):
    """A reader's message to the newsroom — submitted from the site's feedback
    page, with or without an account, and read by staff in the Django admin."""

    name = models.CharField(max_length=150, blank=True)
    email = models.EmailField(blank=True)
    message = models.TextField()
    edition = models.CharField(max_length=2, choices=Edition.choices, null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name_plural = 'feedback'
        indexes = [models.Index(fields=['edition'])]

    def __str__(self):
        return f'Feedback from {self.name or self.email or "anonymous"}'


class Enquiry(TimeStampedModel):
    """A "Contact us" message — submitted publicly from the site's contact
    page, read and answered (by email) by the superadmin from the dashboard's
    Enquiries inbox. Unlike Feedback, the sender must leave a name and email
    so the newsroom can reply."""

    name = models.CharField(max_length=150)
    email = models.EmailField()
    phone = models.CharField(max_length=30, blank=True)
    subject = models.CharField(max_length=200)
    message = models.TextField()
    edition = models.CharField(max_length=2, choices=Edition.choices, null=True, blank=True)
    is_read = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']
        verbose_name_plural = 'enquiries'
        indexes = [models.Index(fields=['is_read'])]

    def __str__(self):
        return f'Enquiry from {self.name}: {self.subject}'


class CompanyDetails(TimeStampedModel):
    """The company details on the public contact page, edited by the superadmin
    from the dashboard. One row only — always read through `load()`. Shared by
    both editions, with `_np` fields for the Nepali one. A blank field is hidden
    on the page."""

    name = models.CharField(max_length=150, default='Nepali Awaz')
    name_np = models.CharField(max_length=150, blank=True, default='नेपाली आवाज')
    phone = models.CharField(max_length=30, blank=True, default='XXXXXXXXXX')
    email = models.EmailField(blank=True, default='awaznepali383@gmail.com')
    address = models.CharField(max_length=255, blank=True, default='www.nepaliawaz.com')
    address_np = models.CharField(max_length=255, blank=True, default='www.nepaliawaz.com')
    location = models.CharField(max_length=150, blank=True, default='Kathmandu, Nepal')
    location_np = models.CharField(max_length=150, blank=True, default='काठमाडौं, नेपाल')
    # The site's masthead logo (header + footer). Blank = the frontend's bundled
    # logo. `logo_dark` is the variant for dark backgrounds (the footer, dark
    # mode); blank falls back to `logo`.
    logo = models.ImageField(upload_to='branding/', blank=True, null=True)
    logo_dark = models.ImageField(upload_to='branding/', blank=True, null=True)
    # The footer's tagline under the logo, and its social links. A blank social
    # link hides that icon.
    tagline = models.CharField(
        max_length=300, blank=True,
        default='News from your own ward first, then the wider world — plus media, a Bikram Sambat calendar and daily rashifal.',
    )
    tagline_np = models.CharField(
        max_length=300, blank=True,
        default='पहिले आफ्नै वडाको समाचार, त्यसपछि देश र विश्व — साथै मिडिया, विक्रम सम्वत् पात्रो र दैनिक राशिफल।',
    )
    facebook_url = models.URLField(blank=True, default='https://www.facebook.com/profile.php?id=61595607674998')
    instagram_url = models.URLField(blank=True, default='https://www.instagram.com/awaznepali383/')
    twitter_url = models.URLField(blank=True, default='https://x.com/NepaliAwaz915')

    class Meta:
        verbose_name_plural = 'company details'

    def __str__(self):
        return self.name

    @classmethod
    def load(cls):
        details, _ = cls.objects.get_or_create(pk=1)
        return details
