from datetime import datetime, timezone

import psutil

from app.database.database import get_database_connection


class ProcessHistoryService:

    TOP_PROCESS_LIMIT = 10

    def collect_and_save_process_metrics(self):
        processes = []

        for process in psutil.process_iter(
            attrs=[
                "pid",
                "name",
                "memory_info",
                "memory_percent",
                "create_time",
            ]
        ):
            try:
                info = process.info

                memory_info = info.get("memory_info")

                if memory_info is None:
                    continue

                cpu_percent = process.cpu_percent(interval=None)

                processes.append(
                    {
                        "pid": info["pid"],
                        "name": info.get("name") or "Unknown",
                        "process_start_time": info.get("create_time"),
                        "cpu_percent": max(0, cpu_percent),
                        "memory_mb": memory_info.rss / (1024 * 1024),
                        "memory_percent": info.get("memory_percent") or 0,
                    }
                )

            except (
                psutil.NoSuchProcess,
                psutil.AccessDenied,
                psutil.ZombieProcess,
            ):
                continue

        top_cpu = sorted(
            processes,
            key=lambda item: item["cpu_percent"],
            reverse=True,
        )[: self.TOP_PROCESS_LIMIT]

        top_memory = sorted(
            processes,
            key=lambda item: item["memory_mb"],
            reverse=True,
        )[: self.TOP_PROCESS_LIMIT]

        # Combine both rankings without duplicating processes.
        selected_processes = {
            (process["pid"], process["process_start_time"]): process
            for process in top_cpu + top_memory
        }

        timestamp = datetime.now(timezone.utc).isoformat()

        records = [
            (
                timestamp,
                process["pid"],
                process["name"],
                process["process_start_time"],
                process["cpu_percent"],
                process["memory_mb"],
                process["memory_percent"],
            )
            for process in selected_processes.values()
        ]

        if not records:
            return {
                "success": True,
                "records_saved": 0,
                "message": "No accessible processes were found.",
            }

        with get_database_connection() as connection:
            connection.executemany(
                """
                INSERT INTO process_metrics_history (
                    timestamp,
                    pid,
                    process_name,
                    process_start_time,
                    cpu_percent,
                    memory_mb,
                    memory_percent
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                records,
            )

        return {
            "success": True,
            "records_saved": len(records),
            "timestamp": timestamp,
        }

    def get_process_history(self, hours=1, process_name=None):
        hours = max(1, min(hours, 720))

        from datetime import timedelta

        cutoff = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()

        query = """
            SELECT
                timestamp,
                pid,
                process_name,
                process_start_time,
                cpu_percent,
                memory_mb,
                memory_percent
            FROM process_metrics_history
            WHERE timestamp >= ?
        """

        parameters = [cutoff]

        if process_name:
            query += " AND process_name = ?"
            parameters.append(process_name)

        query += " ORDER BY timestamp ASC"

        with get_database_connection() as connection:
            rows = connection.execute(
                query,
                parameters,
            ).fetchall()

        return {
            "success": True,
            "total_records": len(rows),
            "hours": hours,
            "records": [dict(row) for row in rows],
        }


process_history_service = ProcessHistoryService()
