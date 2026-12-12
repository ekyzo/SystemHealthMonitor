from datetime import datetime, timezone

from app.database.database import get_database_connection


class DatabaseMaintenanceService:

    def save_maintenance_record(
        self,
        operation,
        status,
        details=None,
        duration_ms=None,
    ):

        timestamp = datetime.now(timezone.utc).isoformat()

        with get_database_connection() as connection:

            cursor = connection.execute(
                """
                INSERT INTO database_maintenance_history (
                    timestamp,
                    operation,
                    status,
                    details,
                    duration_ms
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    timestamp,
                    operation,
                    status,
                    details,
                    duration_ms,
                ),
            )

        return {
            "success": True,
            "record_id": cursor.lastrowid,
            "timestamp": timestamp,
        }

    def get_maintenance_history(self, limit=100):

        with get_database_connection() as connection:

            rows = connection.execute(
                """
                SELECT
                    id,
                    timestamp,
                    operation,
                    status,
                    details,
                    duration_ms
                FROM database_maintenance_history
                ORDER BY timestamp DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

        return {
            "success": True,
            "total_records": len(rows),
            "records": [dict(row) for row in rows],
        }


database_maintenance_service = DatabaseMaintenanceService()
