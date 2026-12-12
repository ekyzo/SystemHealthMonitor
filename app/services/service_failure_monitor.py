from datetime import datetime, timezone

import psutil

from app.database.database import get_database_connection


class ServiceFailureMonitor:

    def collect_service_states(self):
        timestamp = datetime.now(timezone.utc).isoformat()

        try:
            services = []

            for service in psutil.win_service_iter():
                try:
                    info = service.as_dict()

                    services.append(
                        {
                            "name": info["name"],
                            "display_name": info.get("display_name") or info["name"],
                            "status": info["status"],
                        }
                    )

                except (
                    psutil.NoSuchProcess,
                    psutil.AccessDenied,
                    psutil.ZombieProcess,
                ):
                    continue

            events = []

            with get_database_connection() as connection:

                for service in services:
                    previous = connection.execute(
                        """
                        SELECT current_status
                        FROM windows_service_states
                        WHERE service_name = ?
                        """,
                        (service["name"],),
                    ).fetchone()

                    previous_status = previous["current_status"] if previous else None

                    current_status = service["status"]

                    if previous_status is not None:
                        event_type = None

                        if previous_status == "running" and current_status == "stopped":
                            event_type = "STOPPED"

                        elif (
                            previous_status == "stopped" and current_status == "running"
                        ):
                            event_type = "RECOVERED"

                        if event_type:
                            connection.execute(
                                """
                                INSERT INTO windows_service_events (
                                    timestamp,
                                    service_name,
                                    display_name,
                                    event_type,
                                    previous_status,
                                    current_status
                                )
                                VALUES (?, ?, ?, ?, ?, ?)
                                """,
                                (
                                    timestamp,
                                    service["name"],
                                    service["display_name"],
                                    event_type,
                                    previous_status,
                                    current_status,
                                ),
                            )

                            events.append(
                                {
                                    "service_name": service["name"],
                                    "display_name": service["display_name"],
                                    "event_type": event_type,
                                    "previous_status": previous_status,
                                    "current_status": current_status,
                                }
                            )

                    connection.execute(
                        """
                        INSERT INTO windows_service_states (
                            service_name,
                            display_name,
                            current_status,
                            updated_at
                        )
                        VALUES (?, ?, ?, ?)
                        ON CONFLICT(service_name)
                        DO UPDATE SET
                            display_name = excluded.display_name,
                            current_status = excluded.current_status,
                            updated_at = excluded.updated_at
                        """,
                        (
                            service["name"],
                            service["display_name"],
                            current_status,
                            timestamp,
                        ),
                    )

            return {
                "success": True,
                "services_checked": len(services),
                "events_detected": len(events),
                "events": events,
                "timestamp": timestamp,
            }

        except Exception as error:
            return {
                "success": False,
                "message": str(error),
                "services_checked": 0,
                "events_detected": 0,
                "events": [],
            }

    def get_service_events(self, limit=100):
        limit = max(1, min(limit, 500))

        with get_database_connection() as connection:
            rows = connection.execute(
                """
                SELECT
                    id,
                    timestamp,
                    service_name,
                    display_name,
                    event_type,
                    previous_status,
                    current_status
                FROM windows_service_events
                ORDER BY timestamp DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

        return {
            "success": True,
            "total_records": len(rows),
            "events": [dict(row) for row in rows],
        }


service_failure_monitor = ServiceFailureMonitor()
