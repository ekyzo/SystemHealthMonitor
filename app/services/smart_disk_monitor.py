import json
import subprocess

POWERSHELL_SCRIPT = r"""
$result = @{
    supported = $false
    message = ""
    disks = @()
}

try {
    $physicalDisks = @(Get-PhysicalDisk -ErrorAction Stop)

    if ($physicalDisks.Count -eq 0) {
        $result.message = "No physical disks were returned by Windows."
    }
    else {
        $result.supported = $true
        $result.message = "Physical disk information retrieved."

        $result.disks = @(
            foreach ($disk in $physicalDisks) {
                $reliability = $null

                try {
                    $reliability = Get-StorageReliabilityCounter `
                        -PhysicalDisk $disk -ErrorAction Stop
                }
                catch {
                    # Reliability counters are optional.
                }

                [PSCustomObject]@{
                    name = $disk.FriendlyName
                    model = $disk.Model
                    serial_number = $disk.SerialNumber
                    media_type = [string]$disk.MediaType
                    bus_type = [string]$disk.BusType
                    size_bytes = $disk.Size
                    health_status = [string]$disk.HealthStatus
                    operational_status = @($disk.OperationalStatus)

                    temperature_c = if ($null -ne $reliability) {
                        $reliability.Temperature
                    } else { $null }

                    power_on_hours = if ($null -ne $reliability) {
                        $reliability.PowerOnHours
                    } else { $null }

                    read_errors_uncorrected = if ($null -ne $reliability) {
                        $reliability.ReadErrorsUncorrected
                    } else { $null }

                    write_errors_uncorrected = if ($null -ne $reliability) {
                        $reliability.WriteErrorsUncorrected
                    } else { $null }

                    wear = if ($null -ne $reliability) {
                        $reliability.Wear
                    } else { $null }

                    reliability_available = ($null -ne $reliability)
                }
            }
        )
    }
}
catch {
    $result.message = $_.Exception.Message
}

$result | ConvertTo-Json -Depth 5 -Compress
"""


def get_smart_disk_health():
    try:
        process = subprocess.run(
            [
                "powershell.exe",
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-Command",
                POWERSHELL_SCRIPT,
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=25,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )

        if process.returncode != 0:
            return {
                "success": False,
                "supported": False,
                "message": process.stderr.strip()
                or "Unable to retrieve physical disk information.",
                "disks": [],
            }

        output = json.loads(process.stdout)

        return {
            "success": True,
            "supported": output.get("supported", False),
            "message": output.get("message", ""),
            "disks": output.get("disks", []),
        }

    except subprocess.TimeoutExpired:
        return {
            "success": False,
            "supported": False,
            "message": "SMART disk health query timed out.",
            "disks": [],
        }

    except json.JSONDecodeError:
        return {
            "success": False,
            "supported": False,
            "message": "Windows returned an invalid SMART information response.",
            "disks": [],
        }

    except Exception as error:
        return {
            "success": False,
            "supported": False,
            "message": str(error),
            "disks": [],
        }
