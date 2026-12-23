from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Application, Participation, Attendance, VolunteerRating
from .serializers import (
    ApplicationCreateSerializer,
    ApplicationListSerializer,
    ApplicationStatusUpdateSerializer,
    ParticipationSerializer,
    ParticipationCreateSerializer,
    AttendanceSerializer,
    VolunteerRatingSerializer,
)
from users.models import Organization
from django.db.models import Count, Sum, Q
from django.core import signing
from django.db.models.functions import TruncMonth
from django.utils import timezone
from datetime import date
from opportunities.models import Opportunity
from users.views import IsAdminUser


# ========== APPLICATIONS ==========

class ApplicationCreateView(generics.CreateAPIView):
    """POST /api/applications/ — Volunteer applies to an opportunity."""
    serializer_class = ApplicationCreateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        application = serializer.save()

        # Create notification for the organization
        from notifications.models import Notification
        org_user = application.opportunity.organization.user
        Notification.objects.create(
            user=org_user,
            title='New application received',
            message=f'{application.volunteer.username} applied to "{application.opportunity.title}"',
            type='application_status',
        )

        return Response({
            'message': 'Application submitted successfully',
            'application': ApplicationListSerializer(application).data,
        }, status=status.HTTP_201_CREATED)


class MyApplicationsView(generics.ListAPIView):
    """GET /api/applications/my/ — Volunteer's own applications."""
    serializer_class = ApplicationListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Application.objects.filter(
            volunteer=self.request.user
        ).order_by('-applied_date')


class OpportunityApplicationsView(generics.ListAPIView):
    """GET /api/applications/opportunity/<id>/ — Applications for a specific opportunity (org only)."""
    serializer_class = ApplicationListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        opportunity_id = self.kwargs['opportunity_id']
        user = self.request.user

        # Only the organization owner can see applications
        try:
            org = Organization.objects.get(user=user)
            return Application.objects.filter(
                opportunity_id=opportunity_id,
                opportunity__organization=org
            ).order_by('-applied_date')
        except Organization.DoesNotExist:
            return Application.objects.none()


class OrganizationApplicationsView(generics.ListAPIView):
    """GET /api/applications/received/ — All applications received by an organization."""
    serializer_class = ApplicationListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        try:
            org = Organization.objects.get(user=self.request.user)
            return Application.objects.filter(
                opportunity__organization=org
            ).order_by('-applied_date')
        except Organization.DoesNotExist:
            return Application.objects.none()

class OrganizationDashboardView(APIView):
    """GET /api/applications/organization-dashboard/"""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):

        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        today = timezone.localdate()

        opportunities = Opportunity.objects.filter(
            organization=org
        )

        applications = Application.objects.filter(
            opportunity__organization=org
        ).exclude(status='withdrawn')

        participations = Participation.objects.filter(
            opportunity__organization=org,
            verified=True
        )

        months = []
        year = today.year
        month = today.month

        for _ in range(5):
            months.insert(0, date(year, month, 1))
            month -= 1

            if month == 0:
                month = 12
                year -= 1

        first_month = months[0]

        monthly_applications = applications.filter(
            applied_date__date__gte=first_month
        ).annotate(
            month=TruncMonth('applied_date')
        ).values('month').annotate(
            total=Count('id')
        )

        monthly_volunteers = applications.filter(
            status='accepted',
            applied_date__date__gte=first_month
        ).annotate(
            month=TruncMonth('applied_date')
        ).values('month').annotate(
            total=Count('volunteer', distinct=True)
        )

        applications_data = {
            item['month'].strftime('%Y-%m'): item['total']
            for item in monthly_applications
        }

        volunteers_data = {
            item['month'].strftime('%Y-%m'): item['total']
            for item in monthly_volunteers
        }

        months_data = [
            {
                'month': item.strftime('%b'),
                'applications': applications_data.get(
                    item.strftime('%Y-%m'), 0
                ),
                'volunteers': volunteers_data.get(
                    item.strftime('%Y-%m'), 0
                )
            }
            for item in months
        ]

        recent_opportunities = list(
    opportunities.annotate(
        applications_count=Count(
            'applications',
            filter=~Q(applications__status='withdrawn')
        )
    ).order_by('-created_at')[:3].values(
                'id',
                'title',
                'category__name',
                'status',
                'start_date',
                'capacity',
                'applications_count'
            )
        )

        recent_applications = ApplicationListSerializer(
            applications.select_related(
                'volunteer',
                'opportunity',
                'opportunity__category'
            ).order_by('-applied_date')[:3],
            many=True
        ).data

        return Response({
            'organization_name': org.org_name,

            'stats': {
                'active_opportunities': opportunities.filter(
                    status='open'
                ).count(),

                'total_applications': applications.count(),

                'active_volunteers': applications.filter(
                    status='accepted'
                ).values('volunteer').distinct().count(),

                'hours_contributed': participations.aggregate(
                    total=Sum('hours_completed')
                )['total'] or 0,
            },

            'monthly_data': months_data,
            'recent_opportunities': recent_opportunities,
            'recent_applications': recent_applications,
        })


class ApplicationUpdateView(generics.UpdateAPIView):
    """PUT /api/applications/<id>/update-status/ — Organization accepts/rejects an application."""
    queryset = Application.objects.all()
    serializer_class = ApplicationStatusUpdateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def update(self, request, *args, **kwargs):
        application = self.get_object()
        user = request.user

        # Only the organization that owns the opportunity can update
        try:
            org = Organization.objects.get(user=user)
            if application.opportunity.organization_id != org.id:
                return Response(
                    {'error': 'You do not have permission to update this application'},
                    status=status.HTTP_403_FORBIDDEN
                )
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Only organizations can update application status'},
                status=status.HTTP_403_FORBIDDEN
            )

        response = super().update(request, *args, **kwargs)

        # Create notification for the volunteer about status change
        from notifications.models import Notification
        application.refresh_from_db()
        if application.status == 'accepted':
            Notification.objects.create(
                user=application.volunteer,
                title='Application accepted! 🎉',
                message=f'Your application to "{application.opportunity.title}" has been accepted.',
                type='application_status',
            )
        elif application.status == 'rejected':
            Notification.objects.create(
                user=application.volunteer,
                title='Application update',
                message=f'Your application to "{application.opportunity.title}" was not accepted this time.',
                type='application_status',
            )

        return response

class WithdrawApplicationView(APIView):
    """DELETE /api/applications/<id>/withdraw/ — Volunteer withdraws their application."""
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        try:
            application = Application.objects.get(pk=pk)
        except Application.DoesNotExist:
            return Response({'error': 'Application not found'}, status=status.HTTP_404_NOT_FOUND)

        # Only the volunteer who applied can withdraw
        if application.volunteer_id != request.user.id:
            return Response(
                {'error': 'You can only withdraw your own applications'},
                status=status.HTTP_403_FORBIDDEN
            )

        application.status = 'withdrawn'
        application.save()
        return Response({'message': 'Application withdrawn successfully'}, status=status.HTTP_200_OK)


# ========== PARTICIPATION ==========


class ParticipationCreateView(generics.CreateAPIView):
    """POST /api/applications/participation/ — Organization records volunteer hours."""
    serializer_class = ParticipationCreateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def create(self, request, *args, **kwargs):
        if request.user.role != 'organization':
            return Response(
                {'error': 'Only organizations can record volunteer hours'},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        volunteer_id = request.data.get('volunteer')
        opportunity_id = request.data.get('opportunity')
        completion_date = request.data.get('completion_date')
        hours = request.data.get('hours_completed')

        try:
            opportunity = Opportunity.objects.get(
                id=opportunity_id,
                organization=org
            )
        except (Opportunity.DoesNotExist, ValueError, TypeError):
            return Response(
                {'error': 'Opportunity not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        if not Application.objects.filter(
            volunteer_id=volunteer_id,
            opportunity=opportunity,
            status='accepted'
        ).exists():
            return Response(
                {'error': 'Volunteer must have an accepted application'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not Attendance.objects.filter(
            volunteer_id=volunteer_id,
            opportunity=opportunity,
            organization=org,
            date=completion_date,
            status='present'
        ).exists():
            return Response(
                {'error': 'Volunteer must have present attendance on this date'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if Participation.objects.filter(
            volunteer_id=volunteer_id,
            opportunity=opportunity,
            completion_date=completion_date
        ).exists():
            return Response(
                {'error': 'Hours have already been recorded for this date'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        participation = serializer.save()

        return Response(
            ParticipationSerializer(participation).data,
            status=status.HTTP_201_CREATED
        )


class MyParticipationView(generics.ListAPIView):
    """GET /api/applications/participation/my/ — Volunteer's participation history."""
    serializer_class = ParticipationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Participation.objects.filter(
            volunteer=self.request.user
        ).order_by('-completion_date')



class VolunteerStatsView(APIView):
    """GET /api/applications/stats/ — Volunteer statistics."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from django.utils import timezone

        participations = Participation.objects.filter(
            volunteer=request.user,
            verified=True
        )

        total_hours = sum(p.hours_completed for p in participations)
        total_activities = participations.count()

        today = timezone.localdate()

        monthly_participations = participations.filter(
            completion_date__year=today.year,
            completion_date__month=today.month
        )

        monthly_hours = sum(
            p.hours_completed for p in monthly_participations
        )

        organizations_count = participations.values(
            'opportunity__organization'
        ).distinct().count()

        return Response({
            'total_hours': total_hours,
            'total_activities': total_activities,
            'monthly_hours': monthly_hours,
            'organizations_count': organizations_count,
            'applications_count': Application.objects.filter(
                volunteer=request.user
            ).count(),
            'accepted_count': Application.objects.filter(
                volunteer=request.user,
                status='accepted'
            ).count(),
        })

        # ========== CERTIFICATES ==========

from django.http import HttpResponse
from .utils import generate_certificate_pdf, generate_hours_report_pdf


class MyCertificatesView(generics.ListAPIView):
    """GET /api/applications/certificates/ — List certificates (verified participations) for the volunteer."""
    serializer_class = ParticipationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Participation.objects.filter(
            volunteer=self.request.user,
            verified=True
        ).order_by('-completion_date')


class DownloadCertificateView(APIView):
    """GET /api/applications/certificates/<id>/download/ — Download a certificate as PDF."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        try:
            participation = Participation.objects.get(
                pk=pk,
                volunteer=request.user,
                verified=True
            )
        except Participation.DoesNotExist:
            return Response(
                {'error': 'Certificate not found or not verified yet'},
                status=status.HTTP_404_NOT_FOUND
            )

        opportunity = participation.opportunity

        pdf_buffer = generate_certificate_pdf(
            volunteer_name=participation.volunteer.username,
            opportunity_title=opportunity.title,
            org_name=opportunity.organization.org_name,
            start_date=str(opportunity.start_date),
            end_date=str(opportunity.end_date or participation.completion_date or ''),
            hours=participation.hours_completed,
            issue_date=str(participation.completion_date or ''),
        )

        response = HttpResponse(pdf_buffer.getvalue(), content_type='application/pdf')
        response['Content-Disposition'] = (
            f'attachment; filename="jusoor_certificate_{pk}.pdf"'
        )
        return response

# ========== VOLUNTEER HOURS REPORT ==========

class VolunteerHoursReportView(APIView):
    """GET /api/applications/hours-report/ — Download volunteer hours report."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        participations = Participation.objects.filter(
            volunteer=request.user,
            verified=True
        ).select_related(
            'opportunity',
            'opportunity__organization',
            'opportunity__category'
        ).order_by('-completion_date')

        total_hours = sum(p.hours_completed for p in participations)
        total_activities = participations.count()

        organizations_count = participations.values(
            'opportunity__organization'
        ).distinct().count()

        category_totals = {}

        for participation in participations:
            category = (
                participation.opportunity.category.name
                if participation.opportunity.category
                else 'Other'
            )

            category_totals[category] = (
                category_totals.get(category, 0)
                + participation.hours_completed
            )

        pdf_buffer = generate_hours_report_pdf(
            volunteer_name=request.user.username,
            total_hours=total_hours,
            total_activities=total_activities,
            organizations_count=organizations_count,
            category_totals=category_totals,
            participations=participations
        )

        response = HttpResponse(
            pdf_buffer.getvalue(),
            content_type='application/pdf'
        )

        response['Content-Disposition'] = (
            'attachment; filename="jusoor_hours_report.pdf"'
        )

        return response

# ========== ORGANIZATION VOLUNTEERS ==========

class OrganizationVolunteersView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        applications = Application.objects.filter(
            opportunity__organization=org,
            status='accepted'
        ).select_related(
            'volunteer',
            'opportunity'
        ).prefetch_related(
            'volunteer__participations'
        )

        volunteers = {}

        for application in applications:
            volunteer = application.volunteer

            if volunteer.id not in volunteers:
                participations = Participation.objects.filter(
                    volunteer=volunteer,
                    opportunity__organization=org,
                    verified=True
                )

                volunteers[volunteer.id] = {
                    'id': volunteer.id,
                    'username': volunteer.username,
                    'email': volunteer.email,
                    'phone': volunteer.phone,
                    'profile_image': volunteer.profile_image.url if volunteer.profile_image else None,
                    'opportunities': [],
                    'total_hours': participations.aggregate(
                        total=Sum('hours_completed')
                    )['total'] or 0,
                }

            opportunity_data = {
                'id': application.opportunity.id,
                'title': application.opportunity.title
            }

            if opportunity_data not in volunteers[volunteer.id]['opportunities']:
                volunteers[volunteer.id]['opportunities'].append(
                    opportunity_data
                )

        return Response(list(volunteers.values()))
# ========== ORGANIZATION HOURS LOG ==========

class OrganizationHoursLogView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        participations = Participation.objects.filter(
            opportunity__organization=org,
            verified=True
        ).select_related(
            'volunteer',
            'opportunity'
        ).order_by('-completion_date')

        hours_log = []

        for participation in participations:
            hours_log.append({
                'id': participation.id,
                'volunteer': participation.volunteer.username,
                'opportunity': participation.opportunity.title,
                'date': participation.completion_date,
                'hours': participation.hours_completed,
            })

        total_hours = sum(
            record['hours'] for record in hours_log
        )

        return Response({
            'total_hours': total_hours,
            'records': hours_log
        })

# ========== ORGANIZATION ATTENDANCE ==========

class OrganizationAttendanceView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        attendance_records = Attendance.objects.filter(
            organization=org
        ).select_related(
            'volunteer',
            'opportunity'
        ).order_by('-date')

        serializer = AttendanceSerializer(
            attendance_records,
            many=True
        )

        total_records = attendance_records.count()

        present_count = attendance_records.filter(
            status='present'
        ).count()

        attendance_percentage = (
            round((present_count / total_records) * 100)
            if total_records > 0 else 0
        )

        return Response({
            'total_records': total_records,
            'attendance_percentage': attendance_percentage,
            'records': serializer.data
        })

    def post(self, request):
        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = AttendanceSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST
            )

        volunteer = serializer.validated_data['volunteer']
        opportunity = serializer.validated_data['opportunity']
        attendance_date = serializer.validated_data['date']

        if opportunity.organization != org:
            return Response(
                {'error': 'You cannot record attendance for this opportunity'},
                status=status.HTTP_403_FORBIDDEN
            )

        application_exists = Application.objects.filter(
            volunteer=volunteer,
            opportunity=opportunity,
            status='accepted'
        ).exists()

        if not application_exists:
            return Response(
                {'error': 'Volunteer must have an accepted application'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if Attendance.objects.filter(
            volunteer=volunteer,
            opportunity=opportunity,
            date=attendance_date
        ).exists():
            return Response(
                {'error': 'Attendance has already been recorded for this date'},
                status=status.HTTP_400_BAD_REQUEST
            )

        attendance = serializer.save(organization=org)

        return Response(
            AttendanceSerializer(attendance).data,
            status=status.HTTP_201_CREATED
        )

# ========== VOLUNTEER RATINGS ==========

class OrganizationVolunteerRatingsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        ratings = VolunteerRating.objects.filter(
            organization=org
        ).select_related(
            'volunteer',
            'opportunity'
        ).order_by('-created_at')

        serializer = VolunteerRatingSerializer(
            ratings,
            many=True
        )

        return Response({
            'total_ratings': ratings.count(),
            'ratings': serializer.data
        })

    def post(self, request):
        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = VolunteerRatingSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST
            )

        volunteer = serializer.validated_data['volunteer']
        opportunity = serializer.validated_data['opportunity']
        rating = serializer.validated_data['rating']

        if not 1 <= rating <= 5:
            return Response(
                {'error': 'Rating must be between 1 and 5'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if opportunity.organization != org:
            return Response(
                {'error': 'You cannot rate volunteers in this opportunity'},
                status=status.HTTP_403_FORBIDDEN
            )

        accepted = Application.objects.filter(
            volunteer=volunteer,
            opportunity=opportunity,
            status='accepted'
        ).exists()

        if not accepted:
            return Response(
                {'error': 'Volunteer must have an accepted application'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if VolunteerRating.objects.filter(
            volunteer=volunteer,
            organization=org,
            opportunity=opportunity
        ).exists():
            return Response(
                {'error': 'This volunteer has already been rated for this opportunity'},
                status=status.HTTP_400_BAD_REQUEST
            )

        rating_obj = serializer.save(organization=org)

        return Response(
            VolunteerRatingSerializer(rating_obj).data,
            status=status.HTTP_201_CREATED
        )

class GenerateAttendanceQRView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        opportunity_id = request.data.get('opportunity_id')

        try:
            opportunity = Opportunity.objects.get(
                id=opportunity_id,
                organization=org
            )
        except (Opportunity.DoesNotExist, ValueError, TypeError):
            return Response(
                {'error': 'Opportunity not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        token = signing.dumps(
            {'opportunity_id': opportunity.id},
            salt='attendance-qr'
        )

        return Response({
            'token': token,
            'opportunity_id': opportunity.id,
            'opportunity_title': opportunity.title
        })

class ScanAttendanceQRView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        token = request.data.get('token')

        if not token:
            return Response(
                {'error': 'QR token is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            data = signing.loads(
                token,
                salt='attendance-qr',
                max_age=300
            )
        except signing.SignatureExpired:
            return Response(
                {'error': 'QR code has expired'},
                status=status.HTTP_400_BAD_REQUEST
            )
        except signing.BadSignature:
            return Response(
                {'error': 'Invalid QR code'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            opportunity = Opportunity.objects.get(
                id=data['opportunity_id']
            )
        except (Opportunity.DoesNotExist, KeyError):
            return Response(
                {'error': 'Opportunity not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        accepted = Application.objects.filter(
            volunteer=request.user,
            opportunity=opportunity,
            status='accepted'
        ).exists()

        if not accepted:
            return Response(
                {'error': 'You do not have an accepted application for this opportunity'},
                status=status.HTTP_403_FORBIDDEN
            )

        attendance, created = Attendance.objects.get_or_create(
            volunteer=request.user,
            opportunity=opportunity,
            date=date.today(),
            defaults={
                'organization': opportunity.organization,
                'status': 'present'
            }
        )

        if not created:
            return Response({
                'message': 'Attendance already recorded for today',
                'attendance': AttendanceSerializer(attendance).data
            })

        return Response({
            'message': 'Attendance recorded successfully',
            'attendance': AttendanceSerializer(attendance).data
        }, status=status.HTTP_201_CREATED)

# ========== ORGANIZATION REPORTS ==========



class OrganizationReportsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            org = Organization.objects.get(user=request.user)
        except Organization.DoesNotExist:
            return Response(
                {'error': 'Organization not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        today = timezone.localdate()

        opportunities = Opportunity.objects.filter(
            organization=org
        )

        applications = Application.objects.filter(
            opportunity__organization=org
        ).exclude(status='withdrawn')

        participations = Participation.objects.filter(
            opportunity__organization=org,
            verified=True
        )

        attendance = Attendance.objects.filter(
            organization=org
        )

        total_volunteers = applications.filter(
            status='accepted'
        ).values('volunteer').distinct().count()

        total_hours = participations.aggregate(
            total=Sum('hours_completed')
        )['total'] or 0

        published_opportunities = opportunities.filter(
            status='open'
        ).count()

        total_attendance = attendance.count()

        present_count = attendance.filter(
            status='present'
        ).count()

        participation_rate = (
            round((present_count / total_attendance) * 100)
            if total_attendance else 0
        )

        monthly_hours = participations.filter(
            completion_date__year=today.year
        ).annotate(
            month=TruncMonth('completion_date')
        ).values('month').annotate(
            total=Sum('hours_completed')
        ).order_by('month')

        hours_data = {
            item['month'].month: item['total']
            for item in monthly_hours
        }

        monthly_data = [
            {
                'month': date(today.year, month, 1).strftime('%b'),
                'hours': hours_data.get(month, 0)
            }
            for month in range(1, 13)
        ]


        opportunities_summary = []

        for opportunity in opportunities:
            opportunity_applications = applications.filter(
                opportunity=opportunity,
                status='accepted'
            )

            opportunity_participations = participations.filter(
                opportunity=opportunity
            )

            opportunity_attendance = attendance.filter(
                opportunity=opportunity
            )

            volunteers_count = opportunity_applications.values(
                'volunteer'
            ).distinct().count()

            hours = opportunity_participations.aggregate(
                total=Sum('hours_completed')
            )['total'] or 0

            total_records = opportunity_attendance.count()

            present_records = opportunity_attendance.filter(
                status='present'
            ).count()

            attendance_rate = (
                round((present_records / total_records) * 100)
                if total_records else 0
            )

            status_labels = {
                'open': 'Published',
                'closed': 'Closed',
                'draft': 'Draft'
            }

            opportunities_summary.append({
                'opportunity': opportunity.title,
                'volunteers': volunteers_count,
                'total_hours': hours,
                'attendance_rate': attendance_rate,
                'status': status_labels.get(
                    opportunity.status,
                    opportunity.status
                )
            })


        opportunities_by_field = opportunities.values(
            'category__name'
        ).annotate(
            total=Count('id')
        ).order_by('-total')

        field_data = [
            {
                'field': item['category__name'] or 'Uncategorized',
                'count': item['total']
            }
            for item in opportunities_by_field
        ]

        volunteers_per_opportunity = applications.filter(
            status='accepted'
        ).values(
            'opportunity__title'
        ).annotate(
            total=Count('volunteer', distinct=True)
        ).order_by('-total')

        opportunity_volunteers_data = [
            {
                'opportunity': item['opportunity__title'],
                'volunteers': item['total']
            }
            for item in volunteers_per_opportunity
        ]

        accepted_applications = applications.filter(
            status='accepted'
        ).order_by('applied_date')

        first_application_dates = {}

        for application in accepted_applications:
            volunteer_id = application.volunteer_id

            if volunteer_id not in first_application_dates:
                first_application_dates[volunteer_id] = application.applied_date

        new_volunteers_counts = {
            month: 0 for month in range(1, 13)
        }

        for first_date in first_application_dates.values():
            if first_date and first_date.year == today.year:
                new_volunteers_counts[first_date.month] += 1

        new_volunteers_data = [
            {
                'month': date(today.year, month, 1).strftime('%b'),
                'volunteers': new_volunteers_counts[month]
            }
            for month in range(1, 13)
        ]

        return Response({
            'stats': {
                'total_volunteers': total_volunteers,
                'total_hours': total_hours,
                'published_opportunities': published_opportunities,
                'participation_rate': participation_rate,
            },
            'monthly_hours': monthly_data,
            'opportunities_by_field': field_data,
            'volunteers_per_opportunity': opportunity_volunteers_data,
            'new_volunteers_per_month': new_volunteers_data,
            'opportunities_summary': opportunities_summary
        })


from django.contrib.auth import get_user_model
from django.db.models import Count, Sum
from django.utils.dateparse import parse_date


class AdminReportsView(APIView):
    """GET /api/applications/admin-reports/ — Admin platform reports."""

    permission_classes = [IsAdminUser]

    def get(self, request):
        UserModel = get_user_model()

        date_from = parse_date(request.query_params.get('from', ''))
        date_to = parse_date(request.query_params.get('to', ''))

        if date_from and date_to and date_from > date_to:
            return Response(
                {'error': 'Invalid date range'},
                status=status.HTTP_400_BAD_REQUEST
            )

        users = UserModel.objects.all()
        organizations = Organization.objects.all()
        opportunities = Opportunity.objects.all()
        applications = Application.objects.all()
        participations = Participation.objects.filter(verified=True)

        if date_from:
            users = users.filter(created_at__date__gte=date_from)
            organizations = organizations.filter(user__created_at__date__gte=date_from)
            opportunities = opportunities.filter(created_at__date__gte=date_from)
            applications = applications.filter(applied_date__date__gte=date_from)
            participations = participations.filter(completion_date__gte=date_from)

        if date_to:
            users = users.filter(created_at__date__lte=date_to)
            organizations = organizations.filter(user__created_at__date__lte=date_to)
            opportunities = opportunities.filter(created_at__date__lte=date_to)
            applications = applications.filter(applied_date__date__lte=date_to)
            participations = participations.filter(completion_date__lte=date_to)

        report_type = request.query_params.get('type', 'users')

        if report_type == 'users':
            data = {
                'total': users.count(),
                'volunteers': users.filter(role='volunteer').count(),
                'organizations': users.filter(role='organization').count(),
                'admins': users.filter(role='admin').count(),
                'active': users.filter(is_active=True).count(),
                'suspended': users.filter(is_active=False).count(),
                'records': list(users.values(
                    'id', 'username', 'email', 'role',
                    'is_active', 'created_at'
                ))
            }

        elif report_type == 'organizations':
            data = {
                'total': organizations.count(),
                'verified': organizations.filter(verified=True).count(),
                'pending': organizations.filter(verified=False).count(),
                'records': list(organizations.values(
                    'id', 'org_name', 'organization_type',
                    'verified', 'user__email', 'user__created_at'
                ))
            }

        elif report_type == 'opportunities':
            data = {
                'total': opportunities.count(),
                'open': opportunities.filter(status='open').count(),
                'closed': opportunities.filter(status='closed').count(),
                'draft': opportunities.filter(status='draft').count(),
                'records': list(opportunities.values(
                    'id', 'title', 'organization__org_name',
                    'category__name', 'location', 'status',
                    'start_date', 'end_date', 'hours', 'created_at'
                ))
            }

        elif report_type == 'applications':
            total = applications.count()
            accepted = applications.filter(status='accepted').count()

            data = {
                'total': total,
                'under_review': applications.filter(status='under_review').count(),
                'accepted': accepted,
                'rejected': applications.filter(status='rejected').count(),
                'withdrawn': applications.filter(status='withdrawn').count(),
                'acceptance_rate': round(accepted / total * 100, 2) if total else 0,
                'records': list(applications.values(
                    'id', 'volunteer__username',
                    'opportunity__title', 'status', 'applied_date'
                ))
            }

        elif report_type == 'hours':
            data = {
                'total_hours': participations.aggregate(
                    total=Sum('hours_completed')
                )['total'] or 0,
                'total_participations': participations.count(),
                'records': list(participations.values(
                    'volunteer__username',
                    'opportunity__title',
                    'hours_completed',
                    'completion_date'
                ))
            }

        elif report_type == 'monthly':
            data = {
                'users': list(users.values('created_at__month').annotate(
                    total=Count('id')
                ).order_by('created_at__month')),
                'opportunities': list(opportunities.values('created_at__month').annotate(
                    total=Count('id')
                ).order_by('created_at__month')),
                'applications': list(applications.values('applied_date__month').annotate(
                    total=Count('id')
                ).order_by('applied_date__month')),
            }

        else:
            return Response(
                {'error': 'Invalid report type'},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response({
            'report_type': report_type,
            'date_from': date_from,
            'date_to': date_to,
            'data': data
        })

