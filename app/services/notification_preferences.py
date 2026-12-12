import json
import threading

from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
PREFERENCES_FILE = PROJECT_ROOT / "data" / "notification_preferences.json"

DEFAULT_PREFERENCES = {
    "enabled": True,
    "sources": {
        "cpu": True,
        "memory": True,
        "disk": True,
    },
    "severities": {
        "warning": True,
        "critical": True,
    },
}

preferences_lock = threading.RLock()


def get_notification_preferences():
    with preferences_lock:
        if not PREFERENCES_FILE.exists():
            return DEFAULT_PREFERENCES.copy()

        try:
            with open(PREFERENCES_FILE, "r", encoding="utf-8") as file:
                stored_preferences = json.load(file)

            preferences = {
                "enabled": stored_preferences.get(
                    "enabled",
                    DEFAULT_PREFERENCES["enabled"],
                ),
                "sources": {
                    **DEFAULT_PREFERENCES["sources"],
                    **stored_preferences.get("sources", {}),
                },
                "severities": {
                    **DEFAULT_PREFERENCES["severities"],
                    **stored_preferences.get("severities", {}),
                },
            }

            return preferences

        except (OSError, json.JSONDecodeError, TypeError):
            return DEFAULT_PREFERENCES.copy()


def update_notification_preferences(updates):
    with preferences_lock:
        current = get_notification_preferences()

        if "enabled" in updates:
            current["enabled"] = bool(updates["enabled"])

        if "sources" in updates:
            for source, value in updates["sources"].items():
                if source in current["sources"]:
                    current["sources"][source] = bool(value)

        if "severities" in updates:
            for severity, value in updates["severities"].items():
                if severity in current["severities"]:
                    current["severities"][severity] = bool(value)

        PREFERENCES_FILE.parent.mkdir(
            parents=True,
            exist_ok=True,
        )

        temporary_file = PREFERENCES_FILE.with_suffix(".tmp")

        with open(temporary_file, "w", encoding="utf-8") as file:
            json.dump(current, file, indent=4)

        temporary_file.replace(PREFERENCES_FILE)

        return current


def should_send_notification(source, severity):
    preferences = get_notification_preferences()

    if not preferences["enabled"]:
        return False

    if not preferences["sources"].get(source, False):
        return False

    if not preferences["severities"].get(severity.lower(), False):
        return False

    return True
