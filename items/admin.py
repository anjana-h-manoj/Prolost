"""
Admin configuration for items models.
"""
from django.contrib import admin
from .models import Item, Profile, Message


@admin.register(Item)
class ItemAdmin(admin.ModelAdmin):
    list_display = ['title', 'item_type', 'location', 'owner', 'status', 'created_at']
    list_filter = ['item_type', 'status', 'created_at']
    search_fields = ['title', 'description', 'location']


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'phone']


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ['sender', 'receiver', 'content', 'is_read', 'created_at']
    list_filter = ['is_read', 'created_at']
