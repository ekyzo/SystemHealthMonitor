import os
import time
import psutil
import platform

from app.services.network_monitor import NetworkMonitor

network_monitor = NetworkMonitor()

START_TIME = time.time() - psutil.boot_time()


def get_cpu_info():
    """Collect GPU information."""

    return {
        "usage_percent": psutil.cpu_percent(interval=0.2),
        "physical_cores": psutil.cpu_count(logical=False),
        "logical_cores": psutil.cpu_count(logical=True),
        "frequency_mhz": (psutil.cpu_freq().current if psutil.cpu_freq() else None),
    }


def get_memory_info():
    """Collect RAM information."""

    memory = psutil.virtual_memory()

    return {
        "total_gb": round(memory.total / (1024 * 3), 2),
        "used_gb": round(memory.used / (1024 * 3), 2),
        "available_gb": round(memory.available / (1024 * 3), 2),
        "usage_percent": memory.percent,
    }


def get_disk_info():
    """Collect primary disk information."""

    drive = os.environ.get("SystemDrive", "C:")
    disk = psutil.disk_usage(drive + "\\")

    return {
        "drive": drive,
        "total_gb": round(disk.total / (1024**3), 2),
        "used_gb": round(disk.used / (1024**3), 2),
        "free_gb": round(disk.free / (1024**3), 2),
        "usage_percent": disk.percent,
    }


def get_network_info():
    """Collect network traffic counters."""

    network = psutil.net_io_counters()

    return {
        "bytes_sent": network.bytes_sent,
        "bytes_received": network.bytes_recv,
        "packets_sent": network.packets_sent,
        "packets_received": network.packets_recv,
    }


def collect_system_metrics():
    """Collect all system metrics."""

    return {
        "system": get_system_info(),
        "cpu": get_cpu_info(),
        "memory": get_memory_info(),
        "disk": get_disk_info(),
        "network": get_network_info(),
        "network": network_monitor.get_network_speed(),
    }


def get_system_info():
    return {
        "uptime_seconds": int(time.time() - psutil.boot_time()),
        "platform": platform.system(),
        "hostname": platform.node(),
    }
