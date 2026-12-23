from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    RegisterView,
    LoginView,
    ChangePasswordView,
    PasswordResetRequestView,
    PasswordResetVerifyView,
    PasswordResetConfirmView,
    ProfileView,
    OrganizationView,
    AdminCreateUserView,
    AdminUserListView,
    AdminUserDetailView,
    AdminToggleUserStatusView,
    AdminDeleteUserView,
    AdminOrganizationListView,
    AdminVerifyOrganizationView,
    AdminRejectOrganizationView,
    AdminDashboardStatsView,
    AdminRecentActivitiesView,
)

urlpatterns = [
    # Auth
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('change-password/', ChangePasswordView.as_view(), name='change-password'),
        # Password Reset
    path('password-reset/request/', PasswordResetRequestView.as_view(), name='password-reset-request'),
    path('password-reset/verify/', PasswordResetVerifyView.as_view(), name='password-reset-verify'),
    path('password-reset/confirm/', PasswordResetConfirmView.as_view(), name='password-reset-confirm'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # Profile
    path('profile/', ProfileView.as_view(), name='profile'),
    path('organization/', OrganizationView.as_view(), name='organization'),

    # Admin — Users
    path('admin/create/', AdminCreateUserView.as_view(), name='admin-create-user'),
    path('admin/users/', AdminUserListView.as_view(), name='admin-users-list'),
    path('admin/users/<int:pk>/', AdminUserDetailView.as_view(), name='admin-user-detail'),
    path('admin/users/<int:pk>/toggle-status/', AdminToggleUserStatusView.as_view(), name='admin-user-toggle'),
    path('admin/users/<int:pk>/delete/', AdminDeleteUserView.as_view(), name='admin-user-delete'),

    # Admin — Organizations
    path('admin/organizations/', AdminOrganizationListView.as_view(), name='admin-orgs-list'),
    path('admin/organizations/<int:pk>/verify/', AdminVerifyOrganizationView.as_view(), name='admin-org-verify'),
    path('admin/organizations/<int:pk>/reject/', AdminRejectOrganizationView.as_view(), name='admin-org-reject'),
    path('admin/stats/', AdminDashboardStatsView.as_view(), name='admin-stats'),
    path('admin/activities/', AdminRecentActivitiesView.as_view(), name='admin-activities'),
]