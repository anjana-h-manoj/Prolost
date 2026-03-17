"""
DRF serializers for items, matches, and messages.
"""
from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Item, Message, Profile


class OwnerSerializer(serializers.ModelSerializer):
    """Lightweight user serializer for embedding in item responses."""
    class Meta:
        model = User
        fields = ['id', 'username']
        read_only_fields = fields


class ItemSerializer(serializers.ModelSerializer):
    """Full serializer for item CRUD operations."""
    owner = OwnerSerializer(read_only=True)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Item
        fields = [
            'id', 'title', 'description', 'item_type', 'location',
            'date_lost_found', 'image', 'image_url', 'owner', 'status',
            'contact_email', 'contact_phone', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']

    def get_image_url(self, obj):
        if obj.image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.image.url)
            return obj.image.url
        return None


class ItemListSerializer(serializers.ModelSerializer):
    """Condensed serializer for feed/list views."""
    owner = OwnerSerializer(read_only=True)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Item
        fields = [
            'id', 'title', 'description', 'item_type', 'location',
            'date_lost_found', 'image_url', 'owner', 'status', 'created_at',
        ]

    def get_image_url(self, obj):
        if obj.image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.image.url)
            return obj.image.url
        return None


class MatchResultSerializer(serializers.Serializer):
    """Serializer for match results returned by the matching algorithm."""
    item = ItemListSerializer()
    score = serializers.FloatField()
    keyword_score = serializers.FloatField()
    location_score = serializers.FloatField()
    date_score = serializers.FloatField()


class MessageSerializer(serializers.ModelSerializer):
    """Serializer for messages between users."""
    sender = OwnerSerializer(read_only=True)
    receiver = OwnerSerializer(read_only=True)
    receiver_id = serializers.IntegerField(write_only=True)
    item_id = serializers.IntegerField(write_only=True, required=False)

    class Meta:
        model = Message
        fields = [
            'id', 'sender', 'receiver', 'receiver_id', 'item', 'item_id',
            'content', 'is_read', 'created_at',
        ]
        read_only_fields = ['id', 'sender', 'receiver', 'is_read', 'created_at']
