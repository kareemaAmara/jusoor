from django.urls import path
from .views import (
    ApplicationCreateView,
    MyApplicationsView,
    OpportunityApplicationsView,
    OrganizationApplicationsView,
    ApplicationUpdateView,
    OrganizationDashboardView,
    OrganizationVolunteersView,
    OrganizationHoursLogView,
    OrganizationAttendanceView,
    WithdrawApplicationView,
    ParticipationCreateView,
    MyParticipationView,
    VolunteerStatsView,
    MyCertificatesView,
    DownloadCertificateView,
    VolunteerHoursReportView,
    OrganizationVolunteerRatingsView,
    GenerateAttendanceQRView,
    ScanAttendanceQRView,
    OrganizationReportsView,
    AdminReportsView,
)

urlpatterns = [
    # Applications
    path('', ApplicationCreateView.as_view(), name='application-create'),
    path('my/', MyApplicationsView.as_view(), name='my-applications'),
    path('received/', OrganizationApplicationsView.as_view(), name='org-applications'),
    path('organization-dashboard/', OrganizationDashboardView.as_view(), name='organization-dashboard'),
    path('organization-volunteers/', OrganizationVolunteersView.as_view(), name='organization-volunteers'),
    path('organization-hours-log/', OrganizationHoursLogView.as_view(), name='organization-hours-log'),
    path('organization-attendance/', OrganizationAttendanceView.as_view(), name='organization-attendance'),
    path(
    'attendance/qr/generate/',
    GenerateAttendanceQRView.as_view(),
    name='generate-attendance-qr'
),
    path(
    'attendance/qr/scan/',
    ScanAttendanceQRView.as_view(),
    name='scan-attendance-qr'
),
        path('organization-reports/', OrganizationReportsView.as_view(), name='organization-reports'),
    path(
    'organization-volunteer-ratings/',
    OrganizationVolunteerRatingsView.as_view(),
    name='organization-volunteer-ratings'
),
    path('admin-reports/', AdminReportsView.as_view(), name='admin-reports'),
    path('opportunity/<int:opportunity_id>/', OpportunityApplicationsView.as_view(), name='opportunity-applications'),
    path('<int:pk>/update-status/', ApplicationUpdateView.as_view(), name='application-update'),
    path('<int:pk>/withdraw/', WithdrawApplicationView.as_view(), name='application-withdraw'),

        # Participation
    path('participation/', ParticipationCreateView.as_view(), name='participation-create'),
    path('participation/my/', MyParticipationView.as_view(), name='my-participation'),
    path('stats/', VolunteerStatsView.as_view(), name='volunteer-stats'),
    path('hours-report/', VolunteerHoursReportView.as_view(), name='volunteer-hours-report'),

    # Certificates
    path('certificates/', MyCertificatesView.as_view(), name='my-certificates'),
    path('certificates/<int:pk>/download/', DownloadCertificateView.as_view(), name='download-certificate'),

]
