"""
Root URL configuration for prolost project.
Maps API routes and serves the frontend SPA.
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import TemplateView

urlpatterns = [
    path('admin/', admin.site.urls),
    # API routes
    path('api/auth/', include('users.urls')),
    path('api/items/', include('items.urls')),
    # Frontend SPA — catch-all serves index.html
    path('', TemplateView.as_view(template_name='index.html'), name='frontend'),
]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
