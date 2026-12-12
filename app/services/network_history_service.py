from datetime import datetime, timedelta, timezone

from app.database.database import get_database_connection
from app.services.network_monitor import network_monitor


class NetworkHistoryService:

    def save_connectivity_check(self):
        # Perform connectivity measurements.
        result = network_monitor.get_connectivity_status()

        timestamp = datetime.now(timezone.utc).isoformat()

        # Store the measurement in SQLite.
        with get_database_connection() as connection:
            cursor = connection.execute(
                """
                INSERT INTO network_connectivity_history (
                    timestamp,
                    dns_status,
                    internet_status,
                    connection_latency_ms,
                    connection_attempts,
                    successful_attempts,
                    failed_attempts,
                    connection_success_rate_percent
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    timestamp,
                    result["dns_status"],
                    result["internet_status"],
                    result["connection_latency_ms"],
                    result["connection_attempts"],
                    result["successful_attempts"],
                    result["failed_attempts"],
                    result["connection_success_rate_percent"],
                ),
            )

            record_id = cursor.lastrowid

        return {
            "success": True,
            "record_id": record_id,
            "timestamp": timestamp,
            "connectivity": result,
        }

    HISTORY_RANGES = {
        "1h": timedelta(hours=1),
        "24h": timedelta(hours=24),
        "7d": timedelta(days=7),
        "30d": timedelta(days=30),
    }

    def get_connectivity_history(self, time_range="1h", limit=5000):
        if time_range not in self.HISTORY_RANGES:
            raise ValueError("Unsupported history range.")

        cutoff = (
            datetime.now(timezone.utc) - self.HISTORY_RANGES[time_range]
        ).isoformat()

        with get_database_connection() as connection:
            rows = connection.execute(
                """
                SELECT *
                FROM network_connectivity_history
                WHERE timestamp >= ?
                ORDER BY timestamp DESC
                LIMIT ?
                """,
                (cutoff, limit),
            ).fetchall()

        # Return chronological order for chart rendering.
        records = [dict(row) for row in reversed(rows)]

        return {
            "success": True,
            "time_range": time_range,
            "total_records": len(records),
            "records": records,
        }

    def get_connectivity_summary(self, time_range="1h"):
        if time_range not in self.HISTORY_RANGES:
            raise ValueError("Unsupported history range.")

        cutoff = (
            datetime.now(timezone.utc) - self.HISTORY_RANGES[time_range]
        ).isoformat()

        with get_database_connection() as connection:
            summary = connection.execute(
                """
                SELECT
                    COUNT(*) AS total_checks,

                    AVG(connection_latency_ms) AS average_latency_ms,

                    MIN(connection_latency_ms) AS minimum_latency_ms,

                    MAX(connection_latency_ms) AS maximum_latency_ms,

                    SUM(successful_attempts) AS successful_attempts,

                    SUM(failed_attempts) AS failed_attempts,

                    SUM(connection_attempts) AS total_attempts,

                    AVG(
                        CASE WHEN dns_status = 'Connected'
                        THEN 1.0 ELSE 0.0 END
                    ) * 100 AS dns_success_rate

                FROM network_connectivity_history
                WHERE timestamp >= ?
                """,
                (cutoff,),
            ).fetchone()

        total_attempts = summary["total_attempts"] or 0
        successful_attempts = summary["successful_attempts"] or 0

        connection_success_rate = (
            (successful_attempts / total_attempts) * 100 if total_attempts else 0
        )

        return {
            "success": True,
            "time_range": time_range,
            "total_checks": summary["total_checks"] or 0,
            "average_latency_ms": (
                round(summary["average_latency_ms"], 2)
                if summary["average_latency_ms"] is not None
                else None
            ),
            "minimum_latency_ms": (
                round(summary["minimum_latency_ms"], 2)
                if summary["minimum_latency_ms"] is not None
                else None
            ),
            "maximum_latency_ms": (
                round(summary["maximum_latency_ms"], 2)
                if summary["maximum_latency_ms"] is not None
                else None
            ),
            "successful_attempts": successful_attempts,
            "failed_attempts": summary["failed_attempts"] or 0,
            "connection_success_rate_percent": round(connection_success_rate, 2),
            "dns_success_rate_percent": round(summary["dns_success_rate"] or 0, 2),
        }


network_history_service = NetworkHistoryService()
