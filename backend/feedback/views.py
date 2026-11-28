from rest_framework import generics, mixins, viewsets
from rest_framework.permissions import AllowAny

from common.permissions import IsSuperadmin, IsSuperadminOrReadOnly

from .models import CompanyDetails, Enquiry, Feedback
from .serializers import CompanyDetailsSerializer, EnquiryAdminSerializer, EnquirySerializer, FeedbackSerializer


class FeedbackCreateView(generics.CreateAPIView):
    """Public — anonymous readers can submit feedback too."""

    queryset = Feedback.objects.all()
    serializer_class = FeedbackSerializer
    permission_classes = [AllowAny]


class EnquiryCreateView(generics.CreateAPIView):
    """Public "Contact us" — anonymous readers can send an enquiry."""

    queryset = Enquiry.objects.all()
    serializer_class = EnquirySerializer
    permission_classes = [AllowAny]


class EnquiryAdminViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """Superadmin Enquiries inbox — every enquiry from both editions, a
    `PATCH {is_read}` to mark one read/unread, and `DELETE`."""

    queryset = Enquiry.objects.all()
    serializer_class = EnquiryAdminSerializer
    permission_classes = [IsSuperadmin]
    filterset_fields = ['is_read', 'edition']
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']


class CompanyDetailsView(generics.RetrieveUpdateAPIView):
    """The contact page's company details — public read, superadmin `PATCH`."""

    serializer_class = CompanyDetailsSerializer
    permission_classes = [IsSuperadminOrReadOnly]
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_object(self):
        return CompanyDetails.load()
