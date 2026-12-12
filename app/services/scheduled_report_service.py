import json
import logging
import threading

from datetime import datetime
from pathlib import Path

from app.services.report_generation_service import report_generation_service
from app.services.configuration_service import get_configuration

logger = logging.getLogger(__name__)


class ScheduledReportService:

    DAILY_REPORT_HOUR = 8
    WEEKLY_REPORT_HOUR = 8

    PROJECT_ROOT = Path(__file__).resolve().parents[2]
    REPORT_DIRECTORY = PROJECT_ROOT / "reports"
    STATE_FILE = PROJECT_ROOT / "data" / "scheduled_report_state.json"

    def __init__(self):
        self.lock = threading.Lock()

    def get_schedule_state(self):
        if not self.STATE_FILE.exists():
            return {
                "last_daily_run": None,
                "last_weekly_run": None,
            }

        try:
            with self.STATE_FILE.open("r", encoding="utf-8") as file:
                state = json.load(file)

            return {
                "last_daily_run": state.get("last_daily_run"),
                "last_weekly_run": state.get("last_weekly_run"),
            }

        except (OSError, json.JSONDecodeError):
            logger.exception("Unable to read scheduled report state.")
            return {
                "last_daily_run": None,
                "last_weekly_run": None,
            }

    def save_schedule_state(self, state):
        self.STATE_FILE.parent.mkdir(parents=True, exist_ok=True)

        temporary_file = self.STATE_FILE.with_suffix(".tmp")

        with temporary_file.open("w", encoding="utf-8") as file:
            json.dump(state, file, indent=4)

        temporary_file.replace(self.STATE_FILE)

    def generate_scheduled_report(self, report_type):
        if report_type == "daily":
            hours = 24
        elif report_type == "weekly":
            hours = 168
        else:
            raise ValueError("Report type must be 'daily' or 'weekly'.")

        self.REPORT_DIRECTORY.mkdir(parents=True, exist_ok=True)

        now = datetime.now().astimezone()
        timestamp = now.strftime("%Y%m%d_%H%M%S")

        if report_type == "daily":
            filename = f"daily_system_report_{timestamp}.csv"
        else:
            filename = f"weekly_system_report_{timestamp}.csv"

        report_path = self.REPORT_DIRECTORY / filename

        csv_content = report_generation_service.export_report_csv(hours)

        temporary_path = report_path.with_suffix(".tmp")

        with temporary_path.open("w", encoding="utf-8-sig", newline="") as file:
            file.write(csv_content)

        temporary_path.replace(report_path)

        logger.info(
            "Generated %s system report: %s",
            report_type,
            report_path,
        )

        return {
            "success": True,
            "report_type": report_type,
            "filename": filename,
            "path": str(report_path),
        }

    def run_due_reports(self):
        now = datetime.now().astimezone()

        current_date = now.date().isoformat()
        current_week = f"{now.isocalendar().year}-W{now.isocalendar().week:02d}"

        results = []

        with self.lock:
            configuration = get_configuration()
            report_config = configuration.get("reports", {})

            if not report_config.get("enabled", True):
                return results

            state = self.get_schedule_state()

            daily_hour = report_config.get("daily_hour", 8)
            weekly_hour = report_config.get("weekly_hour", 8)
            weekly_day = report_config.get("weekly_day", 0)

            # Daily report
            daily_due = (
                report_config.get("daily_enabled", True)
                and now.hour >= daily_hour
                and state["last_daily_run"] != current_date
            )

            if daily_due:
                try:
                    result = self.generate_scheduled_report("daily")
                    state["last_daily_run"] = current_date
                    results.append(result)

                except Exception:
                    logger.exception("Daily scheduled report generation failed.")

            # Weekly report
            weekly_due = (
                report_config.get("weekly_enabled", True)
                and now.weekday() == weekly_day
                and now.hour >= weekly_hour
                and state["last_weekly_run"] != current_week
            )

            if weekly_due:
                try:
                    result = self.generate_scheduled_report("weekly")
                    state["last_weekly_run"] = current_week
                    results.append(result)

                except Exception:
                    logger.exception("Weekly scheduled report generation failed.")

            self.save_schedule_state(state)

        return results

    def cleanup_old_reports(self, retention_days=90):
        if (
            not isinstance(retention_days, int)
            or isinstance(retention_days, bool)
            or not 1 <= retention_days <= 3650
        ):
            raise ValueError("Report retention must be between 1 and 3650 days.")

        if not self.REPORT_DIRECTORY.exists():
            return {
                "success": True,
                "deleted_reports": 0,
                "reclaimed_bytes": 0,
                "reclaimed_mb": 0.0,
            }

        cutoff_timestamp = datetime.now().astimezone().timestamp() - (
            retention_days * 24 * 60 * 60
        )

        deleted_reports = 0
        reclaimed_bytes = 0

        for report_path in self.REPORT_DIRECTORY.glob("*_system_report_*.csv"):
            if not report_path.is_file():
                continue

            filename = report_path.name

            if not (
                filename.startswith("daily_system_report_")
                or filename.startswith("weekly_system_report_")
            ):
                continue

            try:
                file_stats = report_path.stat()

                if file_stats.st_mtime < cutoff_timestamp:
                    file_size = file_stats.st_size
                    report_path.unlink()

                    deleted_reports += 1
                    reclaimed_bytes += file_size

                    logger.info(
                        "Deleted expired scheduled report: %s",
                        filename,
                    )

            except OSError:
                logger.exception(
                    "Unable to delete expired report: %s",
                    filename,
                )

        return {
            "success": True,
            "deleted_reports": deleted_reports,
            "reclaimed_bytes": reclaimed_bytes,
            "reclaimed_mb": round(reclaimed_bytes / (1024**2), 3),
        }

    def get_generated_reports(self, limit=100):
        if not isinstance(limit, int) or isinstance(limit, bool):
            raise ValueError("Limit must be an integer.")

        if not 1 <= limit <= 500:
            raise ValueError("Limit must be between 1 and 500.")

        if not self.REPORT_DIRECTORY.exists():
            return []

        reports = []

        for report_path in self.REPORT_DIRECTORY.glob("*_system_report_*.csv"):
            if not report_path.is_file():
                continue

            filename = report_path.name

            if filename.startswith("daily_system_report_"):
                report_type = "Daily"
            elif filename.startswith("weekly_system_report_"):
                report_type = "Weekly"
            else:
                continue

            try:
                file_stats = report_path.stat()

                reports.append(
                    {
                        "filename": filename,
                        "report_type": report_type,
                        "created_at": datetime.fromtimestamp(file_stats.st_mtime)
                        .astimezone()
                        .isoformat(),
                        "size_bytes": file_stats.st_size,
                        "size_mb": round(file_stats.st_size / (1024**2), 3),
                    }
                )

            except OSError:
                logger.exception(
                    "Unable to read generated report: %s",
                    filename,
                )

        reports.sort(
            key=lambda report: report["created_at"],
            reverse=True,
        )

        return reports[:limit]


scheduled_report_service = ScheduledReportService()
