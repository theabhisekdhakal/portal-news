from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import CompanyDetailsView, EnquiryAdminViewSet, EnquiryCreateView, FeedbackCreateView

router = DefaultRouter()
router.register('enquiries', EnquiryAdminViewSet, basename='enquiry')

urlpatterns = router.urls + [
    path('feedback/', FeedbackCreateView.as_view(), name='feedback-create'),
    path('contact/', EnquiryCreateView.as_view(), name='enquiry-create'),
    path('company-details/', CompanyDetailsView.as_view(), name='company-details'),
]
