from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import User, Organization


class UserRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    org_name = serializers.CharField(required=False, allow_blank=True, write_only=True)
    description = serializers.CharField(required=False, allow_blank=True, write_only=True)
    website = serializers.URLField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'password',
            'phone', 'role', 'skills',
            'interests',
            'org_name', 'description', 'website'
        ]

    def validate_role(self, value):
        if value == 'admin':
            raise serializers.ValidationError(
                "Admin accounts can only be created by an existing administrator."
            )
        return value

    def create(self, validated_data):
        org_name = validated_data.pop('org_name', '')
        description = validated_data.pop('description', '')
        website = validated_data.pop('website', '')

        password = validated_data.pop('password')

        user = User(**validated_data)
        user.set_password(password)
        user.save()

        if user.role == 'organization':
            Organization.objects.create(
                user=user,
                org_name=org_name,
                description=description,
                website=website
            )

        return user

class UserLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = authenticate(username=data['email'], password=data['password'])
        if not user:
            # Try by email
            try:
                u = User.objects.get(email=data['email'])
                user = authenticate(username=u.username, password=data['password'])
            except User.DoesNotExist:
                pass

        if not user:
            raise serializers.ValidationError("Invalid email or password")
        if not user.is_active:
            raise serializers.ValidationError("Account is disabled")

        data['user'] = user
        return data




class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'first_name',
            'last_name',
            'email',
            'phone',
            'role',
            'skills',
            'interests',
            'city',
            'bio',
            'profile_image',
            'cv',
            'created_at',
            'last_login',
            'is_active'
        ]
        read_only_fields = [
            'id',
            'role',
            'created_at',
            'last_login',
            'is_active'
        ]

class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = [
    'id',
    'org_name',
    'organization_type',
    'description',
    'website',
    'facebook',
    'instagram',
    'address',
    'verified'
]
        read_only_fields = ['id', 'verified']

        # ========== ADMIN SERIALIZERS ==========


class AdminUserListSerializer(serializers.ModelSerializer):
    """Full user info for admin panel."""
    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'first_name',
            'last_name',
            'email',
            'phone',
            'profile_image',
            'role',
            'is_active',
            'is_superuser',
            'created_at',
            'last_login'
        ]

class AdminOrganizationSerializer(serializers.ModelSerializer):
    """Full organization info for admin panel."""
    user_info = AdminUserListSerializer(source='user', read_only=True)

    class Meta:
        model = Organization
        fields = [
    'id',
    'org_name',
    'organization_type',
    'description',
    'website',
    'facebook',
    'instagram',
    'address',
    'verified',
    'rejected',
    'user_info'
]


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    """Allow admin to update user status."""
    class Meta:
        model = User
        fields = ['is_active']

class AdminCreateUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = [
            'username',
            'first_name',
            'last_name',
            'email',
            'password',
            'phone',
            'profile_image'
        ]

    def create(self, validated_data):
        password = validated_data.pop('password')

        user = User(**validated_data)
        user.role = 'admin'
        user.set_password(password)
        user.save()

        return user