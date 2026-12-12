from app.database.database import (
    get_database_connection,
    get_database_size,
    check_database_integrity,
)


class DatabaseStatisticsService:

    TABLES = (
        "metrics_history",
        "network_connectivity_history",
        "system_alerts",
    )

    def get_statistics(self, include_integrity=False):

        with get_database_connection() as connection:

            record_counts = {}

            for table in self.TABLES:
                result = connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()

                record_counts[table] = result[0]

        storage = get_database_size()

        result = {
            "success": True,
            "storage": storage,
            "record_counts": record_counts,
            "total_records": sum(record_counts.values()),
        }

        if include_integrity:
            result["integrity"] = check_database_integrity()

        return result


database_statistics_service = DatabaseStatisticsService()
