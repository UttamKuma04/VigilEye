from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import FaceProfile, User


@admin.register(User)
class VigilEyeUserAdmin(UserAdmin):
    list_display = ("username", "email", "full_name", "role", "is_staff")
    list_filter = ("role", "is_staff", "is_superuser")
    fieldsets = UserAdmin.fieldsets + (
        ("VigilEye", {"fields": ("role", "full_name")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("VigilEye", {"fields": ("role", "full_name", "email")}),
    )


@admin.register(FaceProfile)
class FaceProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "consent_given_at", "created_at")
    readonly_fields = ("embedding", "created_at", "updated_at")
