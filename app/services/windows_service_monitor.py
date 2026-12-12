import psutil
import subprocess


class WindowsServiceMonitor:

    def get_services(self):
        services = []

        for service in psutil.win_service_iter():
            try:
                details = service.as_dict()

                services.append(
                    {
                        "name": details.get("name"),
                        "display_name": details.get("display_name"),
                        "status": details.get("status"),
                        "start_type": details.get("start_type"),
                        "username": details.get("username"),
                        "pid": details.get("pid"),
                        "description": details.get("description"),
                    }
                )

            except (
                psutil.NoSuchProcess,
                psutil.AccessDenied,
                FileNotFoundError,
                OSError,
            ):
                continue

        return services

    def get_service(self, service_name):
        try:
            service = psutil.win_service_get(service_name)
            details = service.as_dict()

            return {
                "name": details.get("name"),
                "display_name": details.get("display_name"),
                "status": details.get("status"),
                "startup_type": details.get("start_type"),
                "pid": details.get("pid"),
                "username": details.get("username"),
                "binary_path": details.get("binpath"),
            }

        except psutil.NoSuchProcess:
            return None

    def control_service(self, service_name, action):

        if action not in ("start", "stop"):
            return {
                "success": False,
                "message": "Invalid service action.",
            }

        try:
            service = psutil.win_service_get(service_name)

            command = (
                ["sc.exe", "start", service_name]
                if action == "start"
                else ["sc.exe", "stop", service_name]
            )

            result = subprocess.run(
                command,
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )

            output = (result.stdout + result.stderr).strip()

            if result.returncode != 0:
                return {
                    "success": False,
                    "message": output or "Windows service operation failed.",
                }

            return {
                "success": True,
                "message": f"Service {action} command submitted.",
                "details": output,
                "service": self.get_service(service_name),
            }

        except psutil.NoSuchProcess:
            return {
                "success": False,
                "message": "Service not found.",
            }

        except psutil.AccessDenied:
            return {
                "success": False,
                "message": "Access denied. Administrator privileges may be required.",
            }

        except subprocess.TimeoutExpired:
            return {
                "success": False,
                "message": "Windows service operation timed out.",
            }

        except OSError as error:
            return {
                "success": False,
                "message": f"Windows service operation failed: {error}",
            }


windows_service_monitor = WindowsServiceMonitor()
