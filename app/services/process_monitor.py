import psutil
from datetime import datetime


def get_process_info():
    processes = []

    for process in psutil.process_iter():
        try:
            with process.oneshot():
                pid = process.pid
                name = process.name()
                status = process.status()
                memory_info = process.memory_info()
                create_time = process.create_time()

                try:
                    executable_path = process.exe()
                except (psutil.AccessDenied, psutil.NoSuchProcess):
                    executable_path = "Unavailable"

                # CPU usage since the previous sample
                cpu_percent = process.cpu_percent(interval=None)

                # Memory consumption
                memory_mb = memory_info.rss / (1024**2)
                memory_percent = process.memory_percent()

                running_seconds = datetime.now().timestamp() - create_time

                processes.append(
                    {
                        "pid": pid,
                        "name": name,
                        "status": status,
                        "cpu_percent": round(cpu_percent, 2),
                        "memory_mb": round(memory_mb, 2),
                        "memory_percent": round(memory_percent, 2),
                        "running_seconds": round(running_seconds, 2),
                        "executable_path": executable_path,
                    }
                )

        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            continue

    return processes
