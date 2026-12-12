import psutil
import socket


class ProcessNetworkMonitor:

    def get_process_network_usage(self):
        process_connections = {}

        for connection in psutil.net_connections(kind="inet"):

            if connection.pid is None:
                continue

            pid = connection.pid

            if pid not in process_connections:
                process_connections[pid] = {
                    "connections": 0,
                    "remote_addresses": set(),
                    "statuses": set(),
                }

            process_connections[pid]["connections"] += 1

            if connection.raddr:
                process_connections[pid]["remote_addresses"].add(
                    f"{connection.raddr.ip}:{connection.raddr.port}"
                )

            process_connections[pid]["statuses"].add(connection.status)

        results = []

        for pid, details in process_connections.items():

            try:
                process = psutil.Process(pid)

                results.append(
                    {
                        "pid": pid,
                        "name": process.name(),
                        "connections": details["connections"],
                        "remote_addresses": list(details["remote_addresses"]),
                        "statuses": list(details["statuses"]),
                    }
                )

            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue

        results.sort(key=lambda item: item["connections"], reverse=True)

        return results


process_network_monitor = ProcessNetworkMonitor()
