import json
import subprocess
import psutil


class HardwareMonitor:

    def run_powershell(self, script):
        try:
            result = subprocess.run(
                ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script],
                capture_output=True,
                text=True,
                timeout=15,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )

            if result.returncode != 0:
                raise RuntimeError(result.stderr.strip())

            if not result.stdout.strip():
                return {}

            return json.loads(result.stdout)

        except subprocess.TimeoutExpired:
            raise RuntimeError("Hardware query timed out.")

        except json.JSONDecodeError:
            raise RuntimeError("Unable to parse hardware information.")

    def get_cpu_information(self):
        script = """
        $cpu = Get-CimInstance Win32_Processor |
            Select-Object -First 1 Name, Manufacturer,
                NumberOfCores, NumberOfLogicalProcessors,
                MaxClockSpeed, CurrentClockSpeed

        $cpu | ConvertTo-Json -Compress
        """

        data = self.run_powershell(script)

        return {
            "name": data.get("Name", "Unknown"),
            "manufacturer": data.get("Manufacturer", "Unknown"),
            "cores": data.get("NumberOfCores", 0),
            "logical_processors": data.get("NumberOfLogicalProcessors", 0),
            "max_clock_mhz": data.get("MaxClockSpeed", 0),
            "current_clock_mhz": data.get("CurrentClockSpeed", 0),
            "usage_percent": psutil.cpu_percent(interval=0.2),
        }

    def get_gpu_information(self):
        script = """
        $gpus = @(
            Get-CimInstance Win32_VideoController |
            Select-Object Name, DriverVersion, VideoProcessor,
                CurrentHorizontalResolution, CurrentVerticalResolution
        )

        ConvertTo-Json -InputObject $gpus -Compress -Depth 3
        """

        data = self.run_powershell(script)

        if isinstance(data, dict):
            data = [data]

        return [
            {
                "name": gpu.get("Name", "Unknown"),
                "driver_version": gpu.get("DriverVersion", "Unknown"),
                "video_processor": gpu.get("VideoProcessor", "Unknown"),
                "resolution": (
                    f'{gpu.get("CurrentHorizontalResolution")} x '
                    f'{gpu.get("CurrentVerticalResolution")}'
                    if gpu.get("CurrentHorizontalResolution")
                    else "Unknown"
                ),
            }
            for gpu in data
        ]

    def get_temperature_sensors(self):
        script = """
        $sensors = @(
            Get-CimInstance -Namespace root/wmi `
                -ClassName MSAcpi_ThermalZoneTemperature `
                -ErrorAction SilentlyContinue |
            Select-Object InstanceName, CurrentTemperature
        )

        ConvertTo-Json -InputObject $sensors -Compress -Depth 3
        """

        try:
            data = self.run_powershell(script)

            if isinstance(data, dict):
                data = [data]

            temperatures = []

            for sensor in data:
                raw_temperature = sensor.get("CurrentTemperature")

                if raw_temperature is None:
                    continue

                celsius = (float(raw_temperature) / 10) - 273.15

                temperatures.append(
                    {
                        "name": sensor.get("InstanceName", "Thermal Zone"),
                        "temperature_celsius": round(celsius, 1),
                    }
                )

            return {"available": len(temperatures) > 0, "sensors": temperatures}

        except Exception:
            return {"available": False, "sensors": []}

    def get_fan_sensors(self):
        script = """
        $fans = @(
            Get-CimInstance Win32_Fan -ErrorAction SilentlyContinue |
            Select-Object Name, Status, DesiredSpeed, VariableSpeed
        )

        ConvertTo-Json -InputObject $fans -Compress -Depth 3
        """

        try:
            data = self.run_powershell(script)

            if isinstance(data, dict):
                data = [data]

            return {"available": len(data) > 0, "fans": data}

        except Exception:
            return {"available": False, "fans": []}

    def get_hardware_metrics(self):
        return {
            "cpu": self.get_cpu_information(),
            "gpu": self.get_gpu_information(),
            "temperatures": self.get_temperature_sensors(),
            "fans": self.get_fan_sensors(),
        }


hardware_monitor = HardwareMonitor()
