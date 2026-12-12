from fastapi import APIRouter, HTTPException, Body

from app.services.configuration_service import (
    get_configuration,
    update_configuration,
    reset_configuration,
)

router = APIRouter()


def validate_configuration(configuration):

    monitoring = configuration["monitoring"]
    thresholds = configuration["alert_thresholds"]
    history = configuration["history"]
    network = configuration["network_alerts"]

    network_check_interval = configuration["monitoring"][
        "network_check_interval_seconds"
    ]

    integrity_check_interval = monitoring["database_integrity_check_interval_hours"]

    if (
        not isinstance(network_check_interval, (int, float))
        or isinstance(network_check_interval, bool)
        or not 10 <= network_check_interval <= 3600
    ):
        raise ValueError("Network check interval must be between 10 and 3600 seconds.")

    if (
        not isinstance(integrity_check_interval, (int, float))
        or isinstance(integrity_check_interval, bool)
        or not 24 <= integrity_check_interval <= 720
    ):
        raise ValueError(
            "Database integrity check interval must be between 24 and 720 hours."
        )

    if not 1 <= monitoring["metrics_interval_seconds"] <= 300:
        raise ValueError("Metrics interval must be between 1 and 300 seconds.")

    if not 1 <= monitoring["cleanup_interval_hours"] <= 168:
        raise ValueError("Cleanup interval must be between 1 and 168 hours.")

    if not 1 <= history["retention_days"] <= 365:
        raise ValueError("History retention must be between 1 and 365 days.")

    for source, values in thresholds.items():

        warning = values["warning"]
        critical = values["critical"]

        if not 1 <= warning <= 100:
            raise ValueError(f"{source} warning threshold must be between 1 and 100.")

        if not 1 <= critical <= 100:
            raise ValueError(f"{source} critical threshold must be between 1 and 100.")

        if warning >= critical:
            raise ValueError(
                f"{source} warning threshold must be lower than its critical threshold."
            )

    if not isinstance(network["enabled"], bool):
        raise ValueError("Network alerts enabled must be true or false.")

    if network["download_threshold_mbps"] <= 0:
        raise ValueError("Download threshold must be greater than zero.")

    if network["upload_threshold_mbps"] <= 0:
        raise ValueError("Upload threshold must be greater than zero.")

    # Scheduled report configuration validation.
    reports = configuration["reports"]

    for setting in ("enabled", "daily_enabled", "weekly_enabled"):
        if not isinstance(reports[setting], bool):
            raise ValueError(f"Report setting '{setting}' must be true or false.")

    for setting in ("daily_hour", "weekly_hour"):
        value = reports[setting]

        if (
            not isinstance(value, int)
            or isinstance(value, bool)
            or not 0 <= value <= 23
        ):
            raise ValueError(f"Report setting '{setting}' must be between 0 and 23.")

    weekly_day = reports["weekly_day"]

    if (
        not isinstance(weekly_day, int)
        or isinstance(weekly_day, bool)
        or not 0 <= weekly_day <= 6
    ):
        raise ValueError("Report setting 'weekly_day' must be between 0 and 6.")


@router.get("/api/configuration")
def get_application_configuration():

    return {"success": True, "configuration": get_configuration()}


@router.patch("/api/configuration")
def update_application_configuration(updates: dict = Body(...)):

    try:
        if not isinstance(updates, dict) or not updates:
            raise ValueError("Configuration updates cannot be empty.")

        current = get_configuration()

        # Build a candidate configuration before saving.
        from copy import deepcopy

        candidate = deepcopy(current)

        def merge_known_settings(target, incoming, path=""):

            for key, value in incoming.items():

                if key not in target:
                    raise ValueError(f"Unknown configuration setting: {path}{key}")

                if isinstance(target[key], dict):
                    if not isinstance(value, dict):
                        raise ValueError(f"{path}{key} must be an object.")

                    merge_known_settings(target[key], value, f"{path}{key}.")

                else:
                    if isinstance(target[key], bool):
                        if not isinstance(value, bool):
                            raise ValueError(f"{path}{key} must be true or false.")

                    elif isinstance(target[key], (int, float)):
                        if isinstance(value, bool) or not isinstance(
                            value, (int, float)
                        ):
                            raise ValueError(f"{path}{key} must be numeric.")

                    else:
                        raise ValueError(f"Invalid configuration type: {path}{key}")

                    target[key] = value

        merge_known_settings(candidate, updates)

        validate_configuration(candidate)

        saved = update_configuration(updates)

        return {
            "success": True,
            "message": "Configuration updated successfully.",
            "configuration": saved,
        }

    except (ValueError, TypeError, KeyError) as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.post("/api/configuration/reset")
def reset_application_configuration():

    configuration = reset_configuration()

    return {
        "success": True,
        "message": "Configuration restored to defaults.",
        "configuration": configuration,
    }
