import time
import psutil


class DiskMonitor:

    def __init__(self):
        self.previous_io = psutil.disk_io_counters()
        self.previous_time = time.monotonic()

    def get_disk_partitions(self):
        partitions = []

        for partition in psutil.disk_partitions(all=False):
            try:
                usage = psutil.disk_usage(partition.mountpoint)

                partitions.append(
                    {
                        "device": partition.device,
                        "mountpoint": partition.mountpoint,
                        "filesystem": partition.fstype,
                        "total_gb": round(usage.total / (1024**3), 2),
                        "used_gb": round(usage.used / (1024**3), 2),
                        "free_gb": round(usage.free / (1024**3), 2),
                        "usage_percent": usage.percent,
                    }
                )

            except (PermissionError, OSError):
                continue

        return partitions

    def get_disk_io(self):
        current_io = psutil.disk_io_counters()
        current_time = time.monotonic()

        elapsed = current_time - self.previous_time

        if not current_io or not self.previous_io or elapsed <= 0:
            read_speed = 0
            write_speed = 0
        else:
            read_speed = (
                max(0, current_io.read_bytes - self.previous_io.read_bytes) / elapsed
            )

            write_speed = (
                max(0, current_io.write_bytes - self.previous_io.write_bytes) / elapsed
            )

        self.previous_io = current_io
        self.previous_time = current_time

        return {
            "read_bytes_per_sec": round(read_speed, 2),
            "write_bytes_per_sec": round(write_speed, 2),
            "read_mbps": round(read_speed / (1024**2), 2),
            "write_mbps": round(write_speed / (1024**2), 2),
            "total_read_gb": (
                round(current_io.read_bytes / (1024**3), 2) if current_io else 0
            ),
            "total_write_gb": (
                round(current_io.write_bytes / (1024**3), 2) if current_io else 0
            ),
            "read_count": current_io.read_count if current_io else 0,
            "write_count": current_io.write_count if current_io else 0,
        }

    def get_disk_metrics(self):
        partitions = self.get_disk_partitions()
        io_metrics = self.get_disk_io()

        total_capacity = sum(partition["total_gb"] for partition in partitions)

        total_used = sum(partition["used_gb"] for partition in partitions)

        total_free = sum(partition["free_gb"] for partition in partitions)

        usage_percent = (total_used / total_capacity) * 100 if total_capacity > 0 else 0

        return {
            "partitions": partitions,
            "summary": {
                "total_capacity_gb": round(total_capacity, 2),
                "total_used_gb": round(total_used, 2),
                "total_free_gb": round(total_free, 2),
                "usage_percent": round(usage_percent, 2),
            },
            "io": io_metrics,
        }


disk_monitor = DiskMonitor()
