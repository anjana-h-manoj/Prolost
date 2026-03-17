"""
Models for the items app: Item (lost/found posts), Profile, and Message.
"""
from django.db import models
from django.contrib.auth.models import User


class Profile(models.Model):
    """Extended user profile information."""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    phone = models.CharField(max_length=15, blank=True)
    bio = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.user.username}'s Profile"


class Item(models.Model):
    """A lost or found item report."""
    TYPE_CHOICES = [
        ('lost', 'Lost'),
        ('found', 'Found'),
    ]
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('resolved', 'Resolved'),
    ]

    title = models.CharField(max_length=200)
    description = models.TextField()
    item_type = models.CharField(max_length=5, choices=TYPE_CHOICES)
    location = models.CharField(max_length=255, blank=True, default='')
    date_lost_found = models.DateField(null=True, blank=True)
    image = models.ImageField(upload_to='items/', null=True, blank=True)
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='items')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    contact_email = models.EmailField(blank=True, default='')
    contact_phone = models.CharField(max_length=15, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.get_item_type_display()}) - {self.status}"


class Message(models.Model):
    """Simple messaging between users about items."""
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_messages')
    receiver = models.ForeignKey(User, on_delete=models.CASCADE, related_name='received_messages')
    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name='messages', null=True, blank=True)
    content = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"From {self.sender.username} to {self.receiver.username}: {self.content[:50]}"
