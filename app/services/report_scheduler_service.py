import json
import logging

from datetime import datetime
from pathlib import Path

from app.services.report_generation_service import (
    report_generation_service,
)

logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parents[2]

REPORT_DIRECTORY = PROJECT_ROOT / "reports"
STATE_FILE = PROJECT_ROOT / "data" / "report_schedule_state.json"


class ReportSchedulerService:

    DAILY_REPORT_TIME = "08:00"
    WEEKLY_REPORT_TIME = "08:05"
    WEEKLY_REPORT_DAY = 0  # Monday

    def load_state(self):
        try:
            if not STATE_FILE.exists():
                return {}

            with open(STATE_FILE, "r", encoding="utf-8") as file:
                return json.load(file)

        except (OSError, json.JSONDecodeError):
            logger.exception("Unable to load report scheduler state.")
            return {}

    def save_state(self, state):
        STATE_FILE.parent.mkdir(parents=True, exist_ok=True)

        temporary_file = STATE_FILE.with_suffix(".tmp")

        with open(temporary_file, "w", encoding="utf-8") as file:
            json.dump(state, file, indent=4)

        temporary_file.replace(STATE_FILE)

    def is_time_due(self, current_time, scheduled_time):
        scheduled_hour, scheduled_minute = map(
            int,
            scheduled_time.split(":"),
        )

        return (
            current_time.hour,
            current_time.minute,
        ) >= (
            scheduled_hour,
            scheduled_minute,
        )

    def generate_scheduled_report(self, report_type, period_hours, filename):
        REPORT_DIRECTORY.mkdir(parents=True, exist_ok=True)

        report_content = report_generation_service.export_report_csv(period_hours)

        report_path = REPORT_DIRECTORY / filename
        temporary_path = report_path.with_suffix(".tmp")

        with open(
            temporary_path,
            "w",
            encoding="utf-8-sig",
            newline="",
        ) as file:
            file.write(report_content)

        temporary_path.replace(report_path)

        logger.info(
            "%s report generated successfully: %s",
            report_type,
            report_path,
        )

        return str(report_path)

    def run_pending_reports(self):
        current_time = datetime.now().astimezone()

        state = self.load_state()

        results = []

        # Daily report
        daily_key = current_time.strftime("%Y-%m-%d")

        if (
            self.is_time_due(current_time, self.DAILY_REPORT_TIME)
            and state.get("last_daily_report") != daily_key
        ):
            try:
                filename = f"system_health_daily_{daily_key}.csv"

                report_path = self.generate_scheduled_report(
                    "Daily",
                    24,
                    filename,
                )

                state["last_daily_report"] = daily_key
                self.save_state(state)

                results.append(
                    {
                        "type": "daily",
                        "success": True,
                        "path": report_path,
                    }
                )

            except Exception:
                logger.exception("Daily report generation failed.")

                results.append(
                    {
                        "type": "daily",
                        "success": False,
                    }
                )

        # Weekly report
        iso_calendar = current_time.isocalendar()

        weekly_key = f"{iso_calendar.year}-W{iso_calendar.week:02d}"

        if (
            current_time.weekday() == self.WEEKLY_REPORT_DAY
            and self.is_time_due(
                current_time,
                self.WEEKLY_REPORT_TIME,
            )
            and state.get("last_weekly_report") != weekly_key
        ):
            try:
                filename = f"system_health_weekly_{weekly_key}.csv"

                report_path = self.generate_scheduled_report(
                    "Weekly",
                    168,
                    filename,
                )

                state["last_weekly_report"] = weekly_key
                self.save_state(state)

                results.append(
                    {
                        "type": "weekly",
                        "success": True,
                        "path": report_path,
                    }
                )

            except Exception:
                logger.exception("Weekly report generation failed.")

                results.append(
                    {
                        "type": "weekly",
                        "success": False,
                    }
                )

        return results


report_scheduler_service = ReportSchedulerService()
