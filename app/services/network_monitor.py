import time
import psutil
import socket


class NetworkMonitor:

    def __init__(self):
        self.previous_stats = psutil.net_io_counters()
        self.previous_time = time.monotonic()

        self.previous_interface_stats = psutil.net_io_counters(pernic=True)
        self.previous_interface_time = time.monotonic()

    def get_network_speed(self):
        current_stats = psutil.net_io_counters()
        current_time = time.monotonic()

        elapsed = current_time - self.previous_time

        upload_speed = 0
        download_speed = 0

        if elapsed > 0:
            upload_speed = (
                current_stats.bytes_sent - self.previous_stats.bytes_sent
            ) / elapsed
            download_speed = (
                current_stats.bytes_recv - self.previous_stats.bytes_recv
            ) / elapsed

        self.previous_stats = current_stats
        self.previous_time = current_time

        return {
            "upload_bytes_per_sec": round(upload_speed, 2),
            "download_bytes_per_sec": round(download_speed, 2),
            "upload_mbps": round(upload_speed * 8 / 1_000_000, 3),
            "download_mbps": round(download_speed * 8 / 1_000_000, 3),
        }

    def get_network_interfaces(self):
        addresses = psutil.net_if_addrs()
        stats = psutil.net_if_stats()
        interface_speeds = self.get_interface_speeds()

        interfaces = []

        for name, address_list in addresses.items():
            interface_stats = stats.get(name)

            ipv4 = []
            ipv6 = []
            subnet_masks = []
            mac_addresses = []

            for address in address_list:

                if address.family == socket.AF_INET:
                    ipv4.append(address.address)

                    if address.netmask:
                        subnet_masks.append(address.netmask)

                elif address.family == socket.AF_INET6:
                    ipv6.append(address.address)

                elif address.family == psutil.AF_LINK:
                    if address.address:
                        mac_addresses.append(address.address)

            interfaces.append(
                {
                    "name": name,
                    "is_up": interface_stats.isup if interface_stats else False,
                    "speed_mbps": interface_stats.speed if interface_stats else 0,
                    "mtu": interface_stats.mtu if interface_stats else 0,
                    "ipv4": ipv4,
                    "ipv6": ipv6,
                    "subnet_masks": subnet_masks,
                    "mac_addresses": mac_addresses,
                    "upload_mbps": interface_speeds.get(name, {}).get("upload_mbps", 0),
                    "download_mbps": interface_speeds.get(name, {}).get(
                        "download_mbps", 0
                    ),
                    "type": self.classify_interface(name),
                }
            )

        return interfaces

    def get_network_totals(self):
        stats = psutil.net_io_counters()

        return {
            "total_uploaded_bytes": stats.bytes_sent,
            "total_downloaded_bytes": stats.bytes_recv,
            "packets_sent": stats.packets_sent,
            "packets_received": stats.packets_recv,
        }

    def get_network_info(self):
        return {
            **self.get_network_speed(),
            **self.get_network_totals(),
            "interfaces": self.get_network_interfaces(),
        }

    def get_interface_speeds(self):
        current_stats = psutil.net_io_counters(pernic=True)
        current_time = time.monotonic()

        elapsed = current_time - self.previous_interface_time

        interface_speeds = {}

        for name, stats in current_stats.items():
            previous = self.previous_interface_stats.get(name)

            upload_mbps = 0
            download_mbps = 0

            if previous and elapsed > 0:
                uploaded = max(0, stats.bytes_sent - previous.bytes_sent)
                downloaded = max(0, stats.bytes_recv - previous.bytes_recv)

                upload_mbps = (uploaded * 8) / elapsed / 1_000_000
                download_mbps = (downloaded * 8) / elapsed / 1_000_000

            interface_speeds[name] = {
                "upload_mbps": round(upload_mbps, 3),
                "download_mbps": round(download_mbps, 3),
            }

        self.previous_interface_stats = current_stats
        self.previous_interface_time = current_time

        return interface_speeds

    def get_connectivity_status(self):
        result = {
            "dns_status": "Unknown",
            "internet_status": "Unknown",
            "connection_latency_ms": None,
            "connection_attempts": 5,
            "successful_attempts": 0,
            "failed_attempts": 0,
            "connection_success_rate_percent": 0,
            "error": None,
        }

        try:
            # Test DNS resolution.
            addresses = socket.getaddrinfo(
                "example.com",
                443,
                type=socket.SOCK_STREAM,
            )

            result["dns_status"] = "Connected"

            target_ip = addresses[0][4][0]

            successful_latencies = []
            last_error = None

            # Perform five TCP connection tests.
            for _ in range(result["connection_attempts"]):
                start_time = time.monotonic()

                try:
                    with socket.create_connection(
                        (target_ip, 443),
                        timeout=2,
                    ):
                        elapsed = time.monotonic() - start_time
                        successful_latencies.append(elapsed * 1000)

                except (socket.timeout, OSError) as error:
                    last_error = str(error)

            successful = len(successful_latencies)
            failed = result["connection_attempts"] - successful

            result["successful_attempts"] = successful
            result["failed_attempts"] = failed

            result["connection_success_rate_percent"] = round(
                (successful / result["connection_attempts"]) * 100,
                2,
            )

            if successful:
                result["internet_status"] = "Connected"

                result["connection_latency_ms"] = round(
                    sum(successful_latencies) / successful,
                    2,
                )

                if failed:
                    result["error"] = (
                        f"{failed} of {result['connection_attempts']} "
                        "TCP connection attempts failed."
                    )
            else:
                result["internet_status"] = "Disconnected"
                result["error"] = last_error or "All TCP connection attempts failed."

        except socket.gaierror:
            result["dns_status"] = "Failed"
            result["internet_status"] = "Unknown"
            result["error"] = "DNS resolution failed"

        except OSError as error:
            result["internet_status"] = "Disconnected"
            result["error"] = str(error)

        return result

    def get_network_configuration(self):
        import subprocess
        import json

        result = {"gateway": [], "dns_servers": [], "hostname": socket.gethostname()}

        try:
            # Get default gateway
            gateway_output = subprocess.run(
                ["ipconfig", "/all"],
                capture_output=True,
                text=True,
                timeout=5,
                check=False,
            )

            current_adapter = None

            for line in gateway_output.stdout.splitlines():
                stripped = line.strip()

                if stripped and not line.startswith(" ") and ":" not in stripped:
                    current_adapter = stripped.rstrip(".")

                if "Default Gateway" in line:
                    parts = line.split(":", 1)

                    if len(parts) > 1:
                        gateway = parts[1].strip()

                        if gateway:
                            result["gateway"].append(
                                {"adapter": current_adapter, "address": gateway}
                            )

            # Get DNS servers using PowerShell
            dns_output = subprocess.run(
                [
                    "powershell",
                    "-NoProfile",
                    "-Command",
                    "Get-DnsClientServerAddress | "
                    "Select-Object InterfaceAlias, ServerAddresses | "
                    "ConvertTo-Json -Depth 3",
                ],
                capture_output=True,
                text=True,
                timeout=10,
                check=False,
            )

            if dns_output.returncode == 0 and dns_output.stdout.strip():
                dns_data = json.loads(dns_output.stdout)

                if isinstance(dns_data, dict):
                    dns_data = [dns_data]

                for adapter in dns_data:
                    for address in adapter.get("ServerAddresses", []):
                        if address:
                            result["dns_servers"].append(
                                {
                                    "adapter": adapter.get("InterfaceAlias"),
                                    "address": address,
                                }
                            )

        except (subprocess.TimeoutExpired, OSError, ValueError) as error:
            result["error"] = str(error)

        return result

    def classify_interface(self, name):
        adapter_name = name.lower()

        if "loopback" in adapter_name:
            return "Loopback"

        if any(
            keyword in adapter_name for keyword in ["wi-fi", "wifi", "wireless", "wlan"]
        ):
            return "Wireless"

        if any(
            keyword in adapter_name
            for keyword in ["ethernet", "gigabit", "realtek", "intel(r) ethernet"]
        ):
            return "Ethernet"

        if any(
            keyword in adapter_name
            for keyword in [
                "vpn",
                "tunnel",
                "virtual",
                "veth",
                "vmware",
                "virtualbox",
                "hyper-v",
                "docker",
                "bluetooth",
            ]
        ):
            return "Virtual / VPN"

        return "Other"


network_monitor = NetworkMonitor()
