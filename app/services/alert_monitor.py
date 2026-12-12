from datetime import datetime, timezone

from app.database.database import get_database_connection
from app.services.system_collector import collect_system_metrics
from app.services.configuration_service import get_configuration


class AlertMonitor:

    def check_metric(self, source, value, thresholds, unit="%"):
        if value >= thresholds["critical"]:
            return {
                "severity": "critical",
                "threshold": thresholds["critical"],
                "title": f"Critical {source.upper()} Usage",
                "message": (
                    f"{source.upper()} usage has reached "
                    f"{value:.2f}{unit}, exceeding the "
                    f"critical threshold of "
                    f"{thresholds['critical']}{unit}."
                ),
            }

        if value >= thresholds["warning"]:
            return {
                "severity": "warning",
                "threshold": thresholds["warning"],
                "title": f"High {source.upper()} Usage",
                "message": (
                    f"{source.upper()} usage has reached "
                    f"{value:.2f}{unit}, exceeding the "
                    f"warning threshold of "
                    f"{thresholds['warning']}{unit}."
                ),
            }

        return None

    def create_alert(
        self, source, severity, title, message, metric_value, threshold_value
    ):
        timestamp = datetime.now(timezone.utc).isoformat()

        with get_database_connection() as connection:

            # Prevent duplicate active or acknowledged alerts.
            existing_alert = connection.execute(
                """
                SELECT id
                FROM system_alerts
                WHERE source = ?
                  AND status IN ('active', 'acknowledged')
                LIMIT 1
                """,
                (source,),
            ).fetchone()

            if existing_alert:
                return {
                    "created": False,
                    "reason": "An unresolved alert already exists.",
                }

            cursor = connection.execute(
                """
                INSERT INTO system_alerts (
                    timestamp,
                    severity,
                    source,
                    title,
                    message,
                    metric_value,
                    threshold_value
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    timestamp,
                    severity,
                    source,
                    title,
                    message,
                    metric_value,
                    threshold_value,
                ),
            )

            return {"created": True, "alert_id": cursor.lastrowid}

    def monitor_system(self):
        metrics = collect_system_metrics()

        configuration = get_configuration()
        thresholds_config = configuration["alert_thresholds"]

        monitored_metrics = {
            "cpu": metrics["cpu"]["usage_percent"],
            "memory": metrics["memory"]["usage_percent"],
            "disk": metrics["disk"]["usage_percent"],
        }

        results = []

        for source, value in monitored_metrics.items():

            value = float(value)
            thresholds = thresholds_config[source]

            alert = self.check_metric(source, value, thresholds)

            if alert is None:
                resolved_count = self.resolve_recovered_alert(source)

                if resolved_count:
                    results.append(
                        {
                            "source": source,
                            "action": "resolved",
                            "count": resolved_count,
                        }
                    )

                continue

            existing_alert = self.update_existing_alert(
                source=source,
                severity=alert["severity"],
                title=alert["title"],
                message=alert["message"],
                metric_value=value,
                threshold_value=alert["threshold"],
            )

            if existing_alert:
                results.append(
                    {
                        "source": source,
                        "action": "updated",
                        "title": alert["title"],
                        "message": alert["message"],
                        **existing_alert,
                    }
                )

            else:
                result = self.create_alert(
                    source=source,
                    severity=alert["severity"],
                    title=alert["title"],
                    message=alert["message"],
                    metric_value=value,
                    threshold_value=alert["threshold"],
                )

                results.append(
                    {
                        "source": source,
                        "action": "created",
                        "severity": alert["severity"],
                        "title": alert["title"],
                        "message": alert["message"],
                        **result,
                    }
                )

        return {
            "success": True,
            "checked_metrics": len(monitored_metrics),
            "results": results,
        }

    def get_alerts(self, status=None, severity=None, limit=100):
        query = """
            SELECT *
            FROM system_alerts
            WHERE 1 = 1
        """
        parameters = []

        if status:
            query += " AND status = ?"
            parameters.append(status)

        if severity:
            query += " AND severity = ?"
            parameters.append(severity)

        query += " ORDER BY timestamp DESC LIMIT ?"
        parameters.append(limit)

        with get_database_connection() as connection:
            rows = connection.execute(query, parameters).fetchall()

        return {
            "success": True,
            "total": len(rows),
            "alerts": [dict(row) for row in rows],
        }

    def update_alert_status(self, alert_id, new_status):
        if new_status not in ("acknowledged", "resolved"):
            raise ValueError("Invalid alert status.")

        timestamp = datetime.now(timezone.utc).isoformat()

        with get_database_connection() as connection:
            existing_alert = connection.execute(
                """
                SELECT id, status
                FROM system_alerts
                WHERE id = ?
                """,
                (alert_id,),
            ).fetchone()

            if not existing_alert:
                return {"success": False, "message": "Alert not found."}

            if existing_alert["status"] == "resolved":
                return {"success": False, "message": "This alert is already resolved."}

            if new_status == "acknowledged":
                connection.execute(
                    """
                    UPDATE system_alerts
                    SET status = ?,
                        acknowledged_at = ?
                    WHERE id = ?
                    """,
                    (new_status, timestamp, alert_id),
                )

            else:
                connection.execute(
                    """
                    UPDATE system_alerts
                    SET status = ?,
                        resolved_at = ?
                    WHERE id = ?
                    """,
                    (new_status, timestamp, alert_id),
                )

        return {"success": True, "alert_id": alert_id, "status": new_status}

    def get_alert_summary(self):
        with get_database_connection() as connection:
            rows = connection.execute("""
                SELECT
                    COUNT(*) AS total,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END)
                        AS active,
                    SUM(CASE WHEN status = 'acknowledged' THEN 1 ELSE 0 END)
                        AS acknowledged,
                    SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END)
                        AS resolved,
                    SUM(CASE WHEN severity = 'critical'
                        AND status != 'resolved' THEN 1 ELSE 0 END)
                        AS critical,
                    SUM(CASE WHEN severity = 'warning'
                        AND status != 'resolved' THEN 1 ELSE 0 END)
                        AS warning
                FROM system_alerts
                """).fetchone()

        return {
            "success": True,
            "summary": {key: value or 0 for key, value in dict(rows).items()},
        }

    def update_existing_alert(
        self, source, severity, title, message, metric_value, threshold_value
    ):
        timestamp = datetime.now(timezone.utc).isoformat()

        severity_rank = {
            "information": 1,
            "warning": 2,
            "critical": 3,
        }

        with get_database_connection() as connection:
            existing_alert = connection.execute(
                """
                SELECT id, severity, status
                FROM system_alerts
                WHERE source = ?
                AND status IN ('active', 'acknowledged')
                ORDER BY id DESC
                LIMIT 1
                """,
                (source,),
            ).fetchone()

            if not existing_alert:
                return None

            previous_severity = existing_alert["severity"]
            severity_changed = previous_severity != severity

            severity_increased = severity_rank.get(
                severity.lower(), 0
            ) > severity_rank.get(previous_severity.lower(), 0)

            if severity_changed:
                connection.execute(
                    """
                    UPDATE system_alerts
                    SET severity = ?,
                        title = ?,
                        message = ?,
                        metric_value = ?,
                        threshold_value = ?
                    WHERE id = ?
                    """,
                    (
                        severity,
                        title,
                        message,
                        metric_value,
                        threshold_value,
                        existing_alert["id"],
                    ),
                )
            else:
                connection.execute(
                    """
                    UPDATE system_alerts
                    SET metric_value = ?,
                        message = ?
                    WHERE id = ?
                    """,
                    (metric_value, message, existing_alert["id"]),
                )

            return {
                "alert_id": existing_alert["id"],
                "previous_severity": previous_severity,
                "severity": severity,
                "severity_changed": severity_changed,
                "severity_increased": severity_increased,
            }

    def resolve_recovered_alert(self, source):
        timestamp = datetime.now(timezone.utc).isoformat()

        with get_database_connection() as connection:
            cursor = connection.execute(
                """
                UPDATE system_alerts
                SET status = 'resolved',
                    resolved_at = ?
                WHERE source = ?
                AND status IN ('active', 'acknowledged')
                """,
                (timestamp, source),
            )

            return cursor.rowcount


alert_monitor = AlertMonitor()
