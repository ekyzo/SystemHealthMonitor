from datetime import datetime, timezone, timedelta

from app.database.database import get_database_connection
from app.services.system_collector import collect_system_metrics
from app.services.disk_monitor import DiskMonitor


class MetricsHistoryService:

    HISTORY_RANGES = {
        "1h": timedelta(hours=1),
        "24h": timedelta(hours=24),
        "7d": timedelta(days=7),
        "30d": timedelta(days=30),
    }

    def __init__(self):
        self.disk_monitor = DiskMonitor()

    # ==========================================
    # SAVE METRICS
    # ==========================================

    def save_metrics(self):

        metrics = collect_system_metrics()

        cpu_usage = metrics["cpu"]["usage_percent"]
        memory_usage = metrics["memory"]["usage_percent"]
        disk_usage = metrics["disk"]["usage_percent"]

        upload_mbps = metrics["network"]["upload_mbps"]
        download_mbps = metrics["network"]["download_mbps"]

        disk_io = self.disk_monitor.get_disk_io()

        read_mbps = disk_io["read_mbps"]
        write_mbps = disk_io["write_mbps"]

        timestamp = datetime.now(timezone.utc).isoformat()

        with get_database_connection() as connection:

            cursor = connection.execute(
                """
                INSERT INTO metrics_history (
                    timestamp,
                    cpu_usage,
                    memory_usage,
                    disk_usage,
                    upload_mbps,
                    download_mbps,
                    read_mbps,
                    write_mbps
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    timestamp,
                    cpu_usage,
                    memory_usage,
                    disk_usage,
                    upload_mbps,
                    download_mbps,
                    read_mbps,
                    write_mbps,
                ),
            )

            record_id = cursor.lastrowid

        return {
            "success": True,
            "record_id": record_id,
            "timestamp": timestamp,
        }

    # ==========================================
    # GET HISTORICAL METRICS
    # ==========================================

    def get_metrics_history(self, time_range="1h"):

        if time_range not in self.HISTORY_RANGES:
            raise ValueError("Invalid time range.")

        cutoff_time = (
            datetime.now(timezone.utc) - self.HISTORY_RANGES[time_range]
        ).isoformat()

        with get_database_connection() as connection:

            rows = connection.execute(
                """
                SELECT *
                FROM metrics_history
                WHERE timestamp >= ?
                ORDER BY timestamp ASC
                """,
                (cutoff_time,),
            ).fetchall()

            records = [dict(row) for row in rows]

        return {
            "time_range": time_range,
            "total_records": len(records),
            "records": records,
        }

    # ==========================================
    # GET HISTORY SUMMARY
    # ==========================================

    def get_history_summary(self, time_range="24h"):

        if time_range not in self.HISTORY_RANGES:
            raise ValueError("Invalid time range.")

        cutoff_time = (
            datetime.now(timezone.utc) - self.HISTORY_RANGES[time_range]
        ).isoformat()

        with get_database_connection() as connection:

            row = connection.execute(
                """
                SELECT
                    COUNT(*) AS total_records,

                    ROUND(AVG(cpu_usage), 2) AS average_cpu,
                    ROUND(MAX(cpu_usage), 2) AS maximum_cpu,

                    ROUND(AVG(memory_usage), 2) AS average_memory,
                    ROUND(MAX(memory_usage), 2) AS maximum_memory,

                    ROUND(AVG(disk_usage), 2) AS average_disk,
                    ROUND(MAX(disk_usage), 2) AS maximum_disk,

                    ROUND(AVG(upload_mbps), 3) AS average_upload,
                    ROUND(MAX(upload_mbps), 3) AS maximum_upload,

                    ROUND(AVG(download_mbps), 3) AS average_download,
                    ROUND(MAX(download_mbps), 3) AS maximum_download

                FROM metrics_history
                WHERE timestamp >= ?
                """,
                (cutoff_time,),
            ).fetchone()

        return {"time_range": time_range, "summary": dict(row)}

    def get_chart_history(self, time_range="1h"):
        if time_range not in self.HISTORY_RANGES:
            raise ValueError("Unsupported time range.")

        from datetime import datetime, timedelta, timezone

        range_duration = self.HISTORY_RANGES[time_range]
        cutoff = datetime.now(timezone.utc) - range_duration

        # Group records into time buckets to keep chart responses small.
        bucket_intervals = {"1h": 10, "24h": 60, "7d": 600, "30d": 1800}

        bucket_seconds = bucket_intervals[time_range]

        with get_database_connection() as connection:
            rows = connection.execute(
                """
                SELECT
                    MIN(timestamp) AS timestamp,
                    AVG(cpu_usage) AS cpu_usage,
                    AVG(memory_usage) AS memory_usage,
                    AVG(disk_usage) AS disk_usage,
                    AVG(upload_mbps) AS upload_mbps,
                    AVG(download_mbps) AS download_mbps,
                    AVG(read_mbps) AS read_mbps,
                    AVG(write_mbps) AS write_mbps,
                    COUNT(*) AS samples
                FROM metrics_history
                WHERE timestamp >= ?
                GROUP BY
                    CAST(strftime('%s', timestamp) AS INTEGER) / ?
                ORDER BY timestamp ASC
                """,
                (cutoff.isoformat(), bucket_seconds),
            ).fetchall()

        records = [dict(row) for row in rows]

        return {
            "time_range": time_range,
            "total_points": len(records),
            "records": records,
        }

    def cleanup_old_metrics(self, retention_days=30):
        from datetime import datetime, timedelta, timezone

        cutoff = (
            datetime.now(timezone.utc) - timedelta(days=retention_days)
        ).isoformat()

        with get_database_connection() as connection:

            metrics_cursor = connection.execute(
                """
                DELETE FROM metrics_history
                WHERE timestamp < ?
                """,
                (cutoff,),
            )

            network_cursor = connection.execute(
                """
                DELETE FROM network_connectivity_history
                WHERE timestamp < ?
                """,
                (cutoff,),
            )

            deleted_metrics = metrics_cursor.rowcount
            deleted_network_checks = network_cursor.rowcount

        return {
            "success": True,
            "retention_days": retention_days,
            "deleted_metrics": deleted_metrics,
            "deleted_network_checks": deleted_network_checks,
            "total_deleted": deleted_metrics + deleted_network_checks,
        }


metrics_history_service = MetricsHistoryService()
