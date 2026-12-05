from rest_framework import serializers
from .models import Category, Opportunity
from users.models import Organization


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'description']



class OrganizationMiniSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)

    class Meta:
        model = Organization
        fields = [
            'id',
            'org_name',
            'description',
            'verified',
            'email',
            'phone',
            'website',
            'address',
            'facebook',
            'instagram'
        ]

class OpportunityListSerializer(serializers.ModelSerializer):
    """Used when listing opportunities (lighter version)."""
    organization = OrganizationMiniSerializer(read_only=True)
    category = CategorySerializer(read_only=True)
    applications_count = serializers.SerializerMethodField()

    class Meta:
        model = Opportunity
        fields = [
            'id', 'title', 'description', 'category', 'location',
            'start_date', 'end_date', 'hours', 'capacity', 'deadline',
            'status', 'image', 'required_skills', 'target_group',
            'organization', 'applications_count', 'created_at'
        ]

    def get_applications_count(self, obj):
        return obj.applications.filter(status='accepted').count()


class OpportunityDetailSerializer(OpportunityListSerializer):
    """Used for detail view (same as list for now, can be extended)."""
    pass


class OpportunityCreateUpdateSerializer(serializers.ModelSerializer):
    """Used for creating & updating opportunities."""
    category_id = serializers.IntegerField(required=False, allow_null=True, write_only=True)
    remove_image = serializers.BooleanField(required=False, write_only=True, default=False)

    class Meta:
        model = Opportunity
        fields = [
    'id', 'title', 'description', 'category_id', 'location',
    'start_date', 'end_date', 'hours', 'capacity', 'deadline',
    'status', 'image', 'required_skills', 'target_group',
    'remove_image'
]
    def create(self, validated_data):
        # organization is set in the view from the logged-in user
        category_id = validated_data.pop('category_id', None)
        request = self.context.get('request')
        organization = Organization.objects.get(user=request.user)
        opportunity = Opportunity.objects.create(
            organization=organization,
            category_id=category_id,
            **validated_data
        )
        return opportunity

    def update(self, instance, validated_data):
        category_id = validated_data.pop('category_id', None)
        remove_image = validated_data.pop('remove_image', False)

        if category_id is not None:
            instance.category_id = category_id

        if remove_image and 'image' not in validated_data and instance.image:
            instance.image.delete(save=False)
            instance.image = None

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        instance.save()
        return instance