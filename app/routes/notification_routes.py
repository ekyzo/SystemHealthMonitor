from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.notification_preferences import (
    get_notification_preferences,
    update_notification_preferences,
)
from app.services.windows_notification_service import (
    send_windows_notification,
)

router = APIRouter(tags=["Notifications"])


class NotificationSourcePreferences(BaseModel):
    cpu: bool | None = None
    memory: bool | None = None
    disk: bool | None = None


class NotificationSeverityPreferences(BaseModel):
    warning: bool | None = None
    critical: bool | None = None


class NotificationPreferencesUpdate(BaseModel):
    enabled: bool | None = None
    sources: NotificationSourcePreferences | None = None
    severities: NotificationSeverityPreferences | None = None


@router.get("/api/notifications/preferences")
def get_preferences():
    return {
        "success": True,
        "preferences": get_notification_preferences(),
    }


@router.patch("/api/notifications/preferences")
def update_preferences(payload: NotificationPreferencesUpdate):
    updates = payload.model_dump(
        exclude_unset=True,
        exclude_none=True,
    )

    preferences = update_notification_preferences(updates)

    return {
        "success": True,
        "message": "Notification preferences updated successfully.",
        "preferences": preferences,
    }


@router.post("/api/notifications/test")
def test_notification():
    success = send_windows_notification(
        title="System Health Monitor",
        message="Your Windows desktop notifications are working correctly!",
        severity="warning",
        source="cpu",
    )

    if not success:
        raise HTTPException(
            status_code=400,
            detail="Notification could not be sent. Check your notification preferences.",
        )

    return {"success": True, "message": "Test notification sent successfully."}
