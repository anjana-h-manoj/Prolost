"""
URL configuration for the items API.
"""
from django.urls import path
from . import views

urlpatterns = [
    # Item CRUD & feed
    path('', views.ItemListCreateView.as_view(), name='item-list-create'),
    path('my/', views.MyItemsView.as_view(), name='my-items'),
    path('<int:pk>/', views.ItemDetailView.as_view(), name='item-detail'),
    path('<int:pk>/matches/', views.match_view, name='item-matches'),
    # Messaging
    path('messages/', views.MessageListCreateView.as_view(), name='message-list-create'),
    path('conversations/', views.conversation_list_view, name='conversation-list'),
]
