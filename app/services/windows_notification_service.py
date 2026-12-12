from winotify import Notification

from app.services.notification_preferences import (
    should_send_notification,
)

APP_ID = "System Health Monitor"


def send_windows_notification(
    title: str,
    message: str,
    severity: str = "information",
    source: str = None,
) -> bool:
    """
    Send a native Windows notification if enabled
    by the user's notification preferences.
    """

    try:
        if source and not should_send_notification(source, severity):
            print(
                f"[Windows Notification] Skipped: "
                f"{source} {severity} notification disabled."
            )
            return False

        notification = Notification(
            app_id=APP_ID,
            title=title,
            msg=message,
            duration="long",
        )

        notification.show()

        print(f"[Windows Notification] " f"{severity.upper()}: {title}")

        return True

    except Exception as error:
        print(f"[Windows Notification] Failed: {error}")

        return False
