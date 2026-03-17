"""
API views for items: CRUD, feed, matching, messaging.
"""
from django.db.models import Q
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response

from .models import Item, Message
from .serializers import (
    ItemSerializer, ItemListSerializer, MatchResultSerializer, MessageSerializer
)
from .matching import find_matches


# ─── Item CRUD ───────────────────────────────────────────────────────────────

class ItemListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/items/          → list all items (with filters)
    POST /api/items/          → create a new item
    """
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ItemSerializer
        return ItemListSerializer

    def get_queryset(self):
        qs = Item.objects.select_related('owner').all()
        # Filter by item type (lost / found)
        item_type = self.request.query_params.get('type')
        if item_type in ('lost', 'found'):
            qs = qs.filter(item_type=item_type)
        # Filter by status
        item_status = self.request.query_params.get('status')
        if item_status in ('active', 'resolved'):
            qs = qs.filter(status=item_status)
        # Filter by location (case-insensitive contains)
        location = self.request.query_params.get('location')
        if location:
            qs = qs.filter(location__icontains=location)
        # Filter by date range
        date_from = self.request.query_params.get('date_from')
        if date_from:
            qs = qs.filter(date_lost_found__gte=date_from)
        date_to = self.request.query_params.get('date_to')
        if date_to:
            qs = qs.filter(date_lost_found__lte=date_to)
        # Search in title and description
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class ItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/items/<id>/   → retrieve item detail
    PUT    /api/items/<id>/   → update item (owner only)
    DELETE /api/items/<id>/   → delete item (owner only)
    """
    serializer_class = ItemSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    queryset = Item.objects.select_related('owner').all()

    def perform_update(self, serializer):
        if serializer.instance.owner != self.request.user:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("You can only edit your own items.")
        serializer.save()

    def perform_destroy(self, instance):
        if instance.owner != self.request.user:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("You can only delete your own items.")
        instance.delete()


# ─── User's Own Items ────────────────────────────────────────────────────────

class MyItemsView(generics.ListAPIView):
    """
    GET /api/items/my/   → list items owned by the current user
    """
    serializer_class = ItemListSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Item.objects.filter(owner=self.request.user).select_related('owner')


# ─── Smart Matching ──────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticatedOrReadOnly])
def match_view(request, pk):
    """
    GET /api/items/<id>/matches/  → find matching items for the given item
    """
    try:
        target_item = Item.objects.get(pk=pk)
    except Item.DoesNotExist:
        return Response({'error': 'Item not found.'}, status=status.HTTP_404_NOT_FOUND)

    # Get all candidate items
    candidates = Item.objects.select_related('owner').all()
    matches = find_matches(target_item, candidates)

    # Serialize results
    serializer = MatchResultSerializer(
        matches, many=True, context={'request': request}
    )
    return Response({
        'target_item': ItemListSerializer(target_item, context={'request': request}).data,
        'matches': serializer.data,
        'total_matches': len(matches),
    })


# ─── Messaging ───────────────────────────────────────────────────────────────

class MessageListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/messages/?user=<id>   → list messages in a conversation
    POST /api/messages/             → send a message
    """
    serializer_class = MessageSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        other_user_id = self.request.query_params.get('user')
        if other_user_id:
            return Message.objects.filter(
                (Q(sender=user) & Q(receiver_id=other_user_id)) |
                (Q(sender_id=other_user_id) & Q(receiver=user))
            ).select_related('sender', 'receiver', 'item')
        # Return all messages for the user
        return Message.objects.filter(
            Q(sender=user) | Q(receiver=user)
        ).select_related('sender', 'receiver', 'item')

    def perform_create(self, serializer):
        serializer.save(sender=self.request.user)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def conversation_list_view(request):
    """
    GET /api/conversations/  → list all users the current user has messaged
    """
    user = request.user
    # Get unique conversation partners
    sent_to = Message.objects.filter(sender=user).values_list('receiver_id', flat=True).distinct()
    received_from = Message.objects.filter(receiver=user).values_list('sender_id', flat=True).distinct()
    partner_ids = set(sent_to) | set(received_from)

    from django.contrib.auth.models import User
    conversations = []
    for pid in partner_ids:
        partner = User.objects.get(id=pid)
        last_msg = Message.objects.filter(
            (Q(sender=user) & Q(receiver_id=pid)) |
            (Q(sender_id=pid) & Q(receiver=user))
        ).order_by('-created_at').first()
        unread = Message.objects.filter(
            sender_id=pid, receiver=user, is_read=False
        ).count()
        conversations.append({
            'user': {'id': partner.id, 'username': partner.username},
            'last_message': last_msg.content[:100] if last_msg else '',
            'last_message_time': last_msg.created_at if last_msg else None,
            'unread_count': unread,
        })

    conversations.sort(key=lambda c: c['last_message_time'] or '', reverse=True)
    return Response(conversations)
