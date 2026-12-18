from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    RegisterView,
    LoginView,
    PasswordResetRequestView,
    PasswordResetVerifyView,
    PasswordResetConfirmView,
    ProfileView,
    OrganizationView,
    AdminUserListView,
    AdminUserDetailView,
    AdminToggleUserStatusView,
    AdminDeleteUserView,
    AdminOrganizationListView,
    AdminVerifyOrganizationView,
    AdminDashboardStatsView,
)

urlpatterns = [
    # Auth
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
        # Password Reset
    path('password-reset/request/', PasswordResetRequestView.as_view(), name='password-reset-request'),
    path('password-reset/verify/', PasswordResetVerifyView.as_view(), name='password-reset-verify'),
    path('password-reset/confirm/', PasswordResetConfirmView.as_view(), name='password-reset-confirm'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # Profile
    path('profile/', ProfileView.as_view(), name='profile'),
    path('organization/', OrganizationView.as_view(), name='organization'),

    # Admin — Users
    path('admin/users/', AdminUserListView.as_view(), name='admin-users-list'),
    path('admin/users/<int:pk>/', AdminUserDetailView.as_view(), name='admin-user-detail'),
    path('admin/users/<int:pk>/toggle-status/', AdminToggleUserStatusView.as_view(), name='admin-user-toggle'),
    path('admin/users/<int:pk>/delete/', AdminDeleteUserView.as_view(), name='admin-user-delete'),

    # Admin — Organizations
    path('admin/organizations/', AdminOrganizationListView.as_view(), name='admin-orgs-list'),
    path('admin/organizations/<int:pk>/verify/', AdminVerifyOrganizationView.as_view(), name='admin-org-verify'),
    path('admin/stats/', AdminDashboardStatsView.as_view(), name='admin-stats'),
]