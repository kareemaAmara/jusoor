from rest_framework import status, generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
import random
from datetime import timedelta

from django.utils import timezone
from django.core import signing
from django.core.mail import send_mail
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError

from .serializers import (
    UserRegisterSerializer,
    UserLoginSerializer,
    UserProfileSerializer,
    OrganizationSerializer,
)
from .models import User, Organization, PasswordResetCode
from rest_framework import filters
from django_filters.rest_framework import DjangoFilterBackend


def get_tokens_for_user(user):
    """Generate access & refresh tokens for a user."""
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class RegisterView(APIView):
    """POST /api/users/register/ — Create a new account."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = UserRegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            tokens = get_tokens_for_user(user)
            return Response({
                'message': 'Account created successfully',
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    """POST /api/users/login/ — Authenticate user."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            tokens = get_tokens_for_user(user)
            return Response({
                'message': 'Login successful',
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            }, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ProfileView(generics.RetrieveUpdateAPIView):
    """GET & PUT /api/users/profile/ — Get or update own profile."""
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class OrganizationView(generics.RetrieveUpdateAPIView):
    """GET & PUT /api/users/organization/ — Get or update org details."""
    serializer_class = OrganizationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return Organization.objects.get(user=self.request.user)

        # ========== ADMIN VIEWS ==========

from .serializers import (
    AdminUserListSerializer,
    AdminOrganizationSerializer,
    AdminUserUpdateSerializer,
)


class IsAdminUser(permissions.BasePermission):
    """Allow access only to admin users."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and (
            request.user.is_superuser or request.user.role == 'admin'
        )


class AdminUserListView(generics.ListAPIView):
    """GET /api/users/admin/users/ — List all users (admin only)."""
    queryset = User.objects.all().order_by('-created_at')
    serializer_class = AdminUserListSerializer
    permission_classes = [IsAdminUser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = {
        'role': ['exact'],
        'is_active': ['exact'],
        'created_at': ['gte', 'lte'],
    }
    search_fields = ['username', 'email']


class AdminUserDetailView(generics.RetrieveAPIView):
    """GET /api/users/admin/users/<id>/ — User details (admin only)."""
    queryset = User.objects.all()
    serializer_class = AdminUserListSerializer
    permission_classes = [IsAdminUser]


class AdminToggleUserStatusView(generics.UpdateAPIView):
    """PUT /api/users/admin/users/<id>/toggle-status/ — Activate/deactivate user."""
    queryset = User.objects.all()
    serializer_class = AdminUserUpdateSerializer
    permission_classes = [IsAdminUser]

    def update(self, request, *args, **kwargs):
        user = self.get_object()
        user.is_active = not user.is_active
        user.save()
        return Response({
            'message': f'User {"activated" if user.is_active else "deactivated"} successfully',
            'is_active': user.is_active,
        })


class AdminDeleteUserView(APIView):
    """DELETE /api/users/admin/users/<id>/ — Delete a user."""
    permission_classes = [IsAdminUser]

    def delete(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        # Prevent deleting other admins
        if user.is_superuser:
            return Response(
                {'error': 'Cannot delete superuser'},
                status=status.HTTP_403_FORBIDDEN
            )

        user.delete()
        return Response({'message': 'User deleted successfully'}, status=status.HTTP_200_OK)


class AdminOrganizationListView(generics.ListAPIView):
    """GET /api/users/admin/organizations/ — List all organizations."""
    queryset = Organization.objects.all().order_by('-id')
    serializer_class = AdminOrganizationSerializer
    permission_classes = [IsAdminUser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['verified']
    search_fields = ['org_name']


class AdminVerifyOrganizationView(APIView):
    """PUT /api/users/admin/organizations/<id>/verify/ — Verify/unverify an organization."""
    permission_classes = [IsAdminUser]

    def put(self, request, pk):
        try:
            org = Organization.objects.get(pk=pk)
        except Organization.DoesNotExist:
            return Response({'error': 'Organization not found'}, status=status.HTTP_404_NOT_FOUND)

        org.verified = not org.verified
        org.save()
        return Response({
            'message': f'Organization {"verified" if org.verified else "unverified"} successfully',
            'verified': org.verified,
        })

class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()

        if not email:
            return Response(
                {'error': 'Email is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if not user:
            return Response(
                {'error': 'This email is not registered. Please check your email address.'},
                status=status.HTTP_404_NOT_FOUND
            )

        PasswordResetCode.objects.filter(
            user=user,
            is_used=False
        ).update(is_used=True)

        code = str(random.randint(100000, 999999))
        expires_at = timezone.now() + timedelta(minutes=10)

        PasswordResetCode.objects.create(
            user=user,
            code=code,
            expires_at=expires_at
        )

        try:
            send_mail(
                subject='Jusoor - Password Reset Code',
                message=f'Your password reset code is: {code}\nThis code expires in 10 minutes.',
                from_email=None,
                recipient_list=[user.email],
                fail_silently=False,
            )
        except Exception:
            PasswordResetCode.objects.filter(
                user=user,
                code=code,
                is_used=False
            ).update(is_used=True)

            return Response(
                {'error': 'Unable to send verification email. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        return Response({
            'message': 'Verification code sent successfully.'
        }, status=status.HTTP_200_OK)

class PasswordResetVerifyView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        code = request.data.get('code', '').strip()

        if not email or not code:
            return Response(
                {'error': 'Email and verification code are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        reset_code = PasswordResetCode.objects.filter(
            user__email__iexact=email,
            code=code,
            is_used=False,
            expires_at__gt=timezone.now(),
            user__is_active=True
        ).order_by('-created_at').first()

        if not reset_code:
            return Response(
                {'error': 'Invalid or expired verification code'},
                status=status.HTTP_400_BAD_REQUEST
            )

        reset_code.is_used = True
        reset_code.save(update_fields=['is_used'])

        reset_token = signing.dumps(
            {'code_id': reset_code.id},
            salt='jusoor-password-reset'
        )

        return Response({
            'message': 'Code verified successfully',
            'reset_token': reset_token
        }, status=status.HTTP_200_OK)

class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        reset_token = request.data.get('reset_token', '')
        new_password = request.data.get('new_password', '')

        if not reset_token or not new_password:
            return Response(
                {'error': 'Reset token and new password are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            token_data = signing.loads(
                reset_token,
                salt='jusoor-password-reset',
                max_age=600
            )

            reset_code = PasswordResetCode.objects.get(
                id=token_data['code_id'],
                is_used=True,
                user__is_active=True
            )

        except (
            signing.BadSignature,
            signing.SignatureExpired,
            PasswordResetCode.DoesNotExist,
            KeyError,
            TypeError
        ):
            return Response(
                {'error': 'Invalid or expired reset session'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = reset_code.user

        try:
            validate_password(new_password, user=user)
        except ValidationError as error:
            return Response(
                {'error': error.messages},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(new_password)
        user.save(update_fields=['password'])

        reset_code.delete()

        PasswordResetCode.objects.filter(
            user=user,
            is_used=False
        ).update(is_used=True)

        return Response(
            {'message': 'Password reset successfully'},
            status=status.HTTP_200_OK
        )

class AdminDashboardStatsView(APIView):
    """GET /api/users/admin/stats/ — Dashboard counters (admin only)."""
    permission_classes = [IsAdminUser]

    def get(self, request):
        from django.db.models import Sum
        from opportunities.models import Opportunity
        from applications.models import Application, Participation

        total_hours = (
            Participation.objects.filter(verified=True)
            .aggregate(total=Sum('hours_completed'))['total'] or 0
        )
        return Response({
            'total_volunteers': User.objects.filter(role='volunteer').count(),
            'total_organizations': Organization.objects.count(),
            'pending_verification': Organization.objects.filter(verified=False).count(),
            'open_opportunities': Opportunity.objects.filter(status='open').count(),
            'total_applications': Application.objects.count(),
            'total_verified_hours': total_hours,
        })