from app.services.system_collector import collect_system_metrics
from app.services.network_monitor import network_monitor
from app.services.configuration_service import get_configuration


class HealthDiagnostics:

    def evaluate_metric(self, name, value, warning, critical, unit="%"):

        if value >= critical:
            status = "critical"
            message = f"{name} usage is critically high."

        elif value >= warning:
            status = "warning"
            message = f"{name} usage is higher than recommended."

        else:
            status = "healthy"
            message = f"{name} usage is within normal limits."

        return {
            "name": name,
            "value": round(value, 2),
            "unit": unit,
            "status": status,
            "warning_threshold": warning,
            "critical_threshold": critical,
            "message": message,
        }

    def get_diagnostics(self):

        metrics = collect_system_metrics()

        configuration = get_configuration()
        thresholds = configuration["alert_thresholds"]

        cpu_usage = metrics["cpu"]["usage_percent"]
        memory_usage = metrics["memory"]["usage_percent"]
        disk_usage = metrics["disk"]["usage_percent"]

        checks = [
            self.evaluate_metric(
                "CPU",
                cpu_usage,
                thresholds["cpu"]["warning"],
                thresholds["cpu"]["critical"],
            ),
            self.evaluate_metric(
                "Memory",
                memory_usage,
                thresholds["memory"]["warning"],
                thresholds["memory"]["critical"],
            ),
            self.evaluate_metric(
                "Disk",
                disk_usage,
                thresholds["disk"]["warning"],
                thresholds["disk"]["critical"],
            ),
        ]

        connectivity = network_monitor.get_connectivity_status()

        network_connected = connectivity.get("connected", False)

        checks.append(
            {
                "name": "Network",
                "value": network_connected,
                "unit": "",
                "status": "healthy" if network_connected else "warning",
                "message": (
                    "Network connectivity is available."
                    if network_connected
                    else "Network connectivity could not be established."
                ),
            }
        )

        critical_count = sum(check["status"] == "critical" for check in checks)

        warning_count = sum(check["status"] == "warning" for check in checks)

        if critical_count:
            overall_status = "critical"
        elif warning_count:
            overall_status = "warning"
        else:
            overall_status = "healthy"

        return {
            "overall_status": overall_status,
            "total_checks": len(checks),
            "healthy_checks": sum(check["status"] == "healthy" for check in checks),
            "warning_checks": warning_count,
            "critical_checks": critical_count,
            "checks": checks,
        }


health_diagnostics = HealthDiagnostics()
