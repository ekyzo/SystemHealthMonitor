import json
import threading
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]

CONFIGURATION_FILE = PROJECT_ROOT / "data" / "application_config.json"

DEFAULT_CONFIGURATION = {
    "alert_thresholds": {
        "cpu": {"warning": 75, "critical": 90},
        "memory": {"warning": 80, "critical": 95},
        "disk": {"warning": 80, "critical": 95},
    },
    "monitoring": {
        "metrics_interval_seconds": 10,
        "cleanup_interval_hours": 24,
        "network_check_interval_seconds": 60,
        "database_integrity_check_interval_hours": 168,
    },
    "history": {"retention_days": 30},
    "network_alerts": {
        "enabled": True,
        "download_threshold_mbps": 50,
        "upload_threshold_mbps": 20,
    },
    "reports": {
        "enabled": True,
        "daily_enabled": True,
        "weekly_enabled": True,
        "daily_hour": 8,
        "weekly_day": 0,
        "weekly_hour": 8,
    },
}

configuration_lock = threading.RLock()


def _merge_configuration(defaults, stored):
    """
    Merge stored configuration with defaults.

    Missing settings automatically receive default values.
    """

    result = {}

    for key, default_value in defaults.items():

        stored_value = stored.get(key)

        if isinstance(default_value, dict):
            if not isinstance(stored_value, dict):
                stored_value = {}

            result[key] = _merge_configuration(default_value, stored_value)

        elif stored_value is not None:
            result[key] = stored_value

        else:
            result[key] = default_value

    return result


def get_configuration():
    with configuration_lock:

        if not CONFIGURATION_FILE.exists():
            return json.loads(json.dumps(DEFAULT_CONFIGURATION))

        try:
            with open(CONFIGURATION_FILE, "r", encoding="utf-8") as file:
                stored_configuration = json.load(file)

            if not isinstance(stored_configuration, dict):
                raise ValueError("Invalid configuration format.")

            return _merge_configuration(DEFAULT_CONFIGURATION, stored_configuration)

        except (OSError, json.JSONDecodeError, ValueError):
            return json.loads(json.dumps(DEFAULT_CONFIGURATION))


def update_configuration(updates):
    """
    Update configuration without overwriting
    unrelated settings.
    """

    with configuration_lock:

        current_configuration = get_configuration()

        updated_configuration = _merge_configuration(current_configuration, updates)

        CONFIGURATION_FILE.parent.mkdir(parents=True, exist_ok=True)

        temporary_file = CONFIGURATION_FILE.with_suffix(".tmp")

        with open(temporary_file, "w", encoding="utf-8") as file:
            json.dump(updated_configuration, file, indent=4)

        temporary_file.replace(CONFIGURATION_FILE)

        return updated_configuration


def reset_configuration():
    with configuration_lock:

        CONFIGURATION_FILE.parent.mkdir(parents=True, exist_ok=True)

        temporary_file = CONFIGURATION_FILE.with_suffix(".tmp")

        with open(temporary_file, "w", encoding="utf-8") as file:
            json.dump(DEFAULT_CONFIGURATION, file, indent=4)

        temporary_file.replace(CONFIGURATION_FILE)

        return get_configuration()
