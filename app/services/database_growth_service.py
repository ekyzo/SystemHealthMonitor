from datetime import datetime, timedelta, timezone

from app.database.database import (
    get_database_connection,
    get_database_size,
)


class DatabaseGrowthService:

    def save_storage_snapshot(self):

        storage = get_database_size()
        timestamp = datetime.now(timezone.utc).isoformat()

        with get_database_connection() as connection:

            cursor = connection.execute(
                """
                INSERT INTO database_size_history (
                    timestamp,
                    database_size_bytes,
                    wal_size_bytes,
                    shm_size_bytes,
                    total_size_bytes
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    timestamp,
                    storage["database_size_bytes"],
                    storage["wal_size_bytes"],
                    storage["shm_size_bytes"],
                    storage["total_size_bytes"],
                ),
            )

        return {
            "success": True,
            "record_id": cursor.lastrowid,
            "timestamp": timestamp,
            "total_size_bytes": storage["total_size_bytes"],
        }

    def get_storage_history(self, days=30):

        cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()

        with get_database_connection() as connection:

            rows = connection.execute(
                """
                SELECT
                    timestamp,
                    database_size_bytes,
                    wal_size_bytes,
                    shm_size_bytes,
                    total_size_bytes
                FROM database_size_history
                WHERE timestamp >= ?
                ORDER BY timestamp ASC
                """,
                (cutoff,),
            ).fetchall()

        records = [dict(row) for row in rows]

        if not records:
            return {
                "success": True,
                "days": days,
                "total_records": 0,
                "growth_bytes": 0,
                "growth_mb": 0,
                "records": [],
            }

        growth_bytes = records[-1]["total_size_bytes"] - records[0]["total_size_bytes"]

        return {
            "success": True,
            "days": days,
            "total_records": len(records),
            "growth_bytes": growth_bytes,
            "growth_mb": round(growth_bytes / (1024**2), 2),
            "records": records,
        }


database_growth_service = DatabaseGrowthService()
