import csv
import io
import json

from datetime import datetime, timedelta, timezone

from app.database.database import get_database_connection, get_database_size
from app.services.system_collector import collect_system_metrics


class ReportGenerationService:

    REPORT_TABLES = [
        "metrics_history",
        "network_connectivity_history",
        "system_alerts",
        "process_metrics_history",
        "database_size_history",
        "database_maintenance_history",
        "windows_service_events",
    ]

    MAX_RECORDS_PER_TABLE = 5000

    def get_table_columns(self, connection, table_name):
        rows = connection.execute(f'PRAGMA table_info("{table_name}")').fetchall()

        return [row["name"] for row in rows]

    def get_table_records(self, connection, table_name, cutoff):
        columns = self.get_table_columns(connection, table_name)

        if not columns:
            return []

        timestamp_column = next(
            (
                column
                for column in ("timestamp", "created_at", "event_time")
                if column in columns
            ),
            None,
        )

        if timestamp_column:
            query = f"""
                SELECT *
                FROM "{table_name}"
                WHERE "{timestamp_column}" >= ?
                ORDER BY "{timestamp_column}" DESC
                LIMIT ?
            """

            rows = connection.execute(
                query,
                (cutoff, self.MAX_RECORDS_PER_TABLE),
            ).fetchall()

        else:
            rows = connection.execute(
                f"""
                    SELECT *
                    FROM "{table_name}"
                    ORDER BY rowid DESC
                    LIMIT ?
                """,
                (self.MAX_RECORDS_PER_TABLE,),
            ).fetchall()

        return [dict(row) for row in rows]

    def generate_report(self, hours=24):

        if not isinstance(hours, int) or isinstance(hours, bool):
            raise ValueError("Report period must be an integer.")

        if hours not in (24, 168, 720):
            raise ValueError("Supported report periods are 24, 168, and 720 hours.")

        generated_at = datetime.now(timezone.utc)
        period_start = generated_at - timedelta(hours=hours)

        cutoff = period_start.isoformat()

        # Collect current system information.
        current_system = collect_system_metrics()

        # Collect database storage information.
        database_storage = get_database_size()

        # Collect historical records.
        historical_data = {}

        with get_database_connection() as connection:

            for table_name in self.REPORT_TABLES:

                try:
                    records = self.get_table_records(
                        connection,
                        table_name,
                        cutoff,
                    )

                    historical_data[table_name] = {
                        "record_count": len(records),
                        "records": records,
                    }

                except Exception as error:
                    historical_data[table_name] = {
                        "record_count": 0,
                        "records": [],
                        "error": str(error),
                    }

        return {
            "metadata": {
                "generated_at": generated_at.isoformat(),
                "period_start": period_start.isoformat(),
                "period_end": generated_at.isoformat(),
                "period_hours": hours,
            },
            "current_system": current_system,
            "database_storage": database_storage,
            "historical_data": historical_data,
        }

    def export_report_csv(self, hours=24):

        report = self.generate_report(hours)

        output = io.StringIO()
        writer = csv.writer(output)

        def write_section(title):
            writer.writerow([])
            writer.writerow([title])
            writer.writerow([])

        def write_key_values(data):
            for key, value in data.items():
                if isinstance(value, (dict, list)):
                    value = json.dumps(value, default=str)

                writer.writerow([key, value])

        # Report metadata.
        write_section("SYSTEM HEALTH REPORT")
        write_key_values(report["metadata"])

        # Current system snapshot.
        write_section("CURRENT SYSTEM STATUS")

        current_system = report["current_system"]

        for section_name, section_data in current_system.items():
            writer.writerow([section_name.upper()])

            if isinstance(section_data, dict):
                write_key_values(section_data)
            elif isinstance(section_data, list):
                writer.writerow([json.dumps(section_data, default=str)])
            else:
                writer.writerow([section_data])

            writer.writerow([])

        # Database storage.
        write_section("DATABASE STORAGE")
        write_key_values(report["database_storage"])

        # Historical records.
        for table_name, table_data in report["historical_data"].items():

            write_section(table_name.upper())

            records = table_data["records"]

            if not records:
                writer.writerow(["No records available for this period."])
                continue

            columns = list(records[0].keys())

            writer.writerow(columns)

            for record in records:
                writer.writerow(
                    [
                        (
                            json.dumps(record.get(column), default=str)
                            if isinstance(record.get(column), (dict, list))
                            else record.get(column)
                        )
                        for column in columns
                    ]
                )

        return output.getvalue()


report_generation_service = ReportGenerationService()
