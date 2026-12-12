import os
import winreg

from pathlib import Path


class StartupMonitor:

    REGISTRY_LOCATIONS = [
        (
            winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\CurrentVersion\Run",
            "Current User",
            "Registry",
        ),
        (
            winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\CurrentVersion\RunOnce",
            "Current User",
            "Registry - RunOnce",
        ),
        (
            winreg.HKEY_LOCAL_MACHINE,
            r"Software\Microsoft\Windows\CurrentVersion\Run",
            "All Users",
            "Registry",
        ),
        (
            winreg.HKEY_LOCAL_MACHINE,
            r"Software\Microsoft\Windows\CurrentVersion\RunOnce",
            "All Users",
            "Registry - RunOnce",
        ),
    ]

    def get_registry_startup_items(self):
        items = []

        for root_key, registry_path, scope, source in self.REGISTRY_LOCATIONS:

            try:
                with winreg.OpenKey(
                    root_key, registry_path, 0, winreg.KEY_READ | winreg.KEY_WOW64_64KEY
                ) as key:

                    index = 0

                    while True:
                        try:
                            name, command, _ = winreg.EnumValue(key, index)

                            items.append(
                                {
                                    "name": name,
                                    "command": str(command),
                                    "scope": scope,
                                    "source": source,
                                    "location": registry_path,
                                }
                            )

                            index += 1

                        except OSError:
                            break

            except (OSError, PermissionError):
                pass

        return items

    def get_startup_folder_items(self):
        items = []

        startup_folders = [
            (
                Path(os.environ.get("APPDATA", ""))
                / "Microsoft"
                / "Windows"
                / "Start Menu"
                / "Programs"
                / "Startup",
                "Current User",
            ),
            (
                Path(os.environ.get("PROGRAMDATA", ""))
                / "Microsoft"
                / "Windows"
                / "Start Menu"
                / "Programs"
                / "Startup",
                "All Users",
            ),
        ]

        for folder, scope in startup_folders:

            if not folder.is_dir():
                continue

            try:
                for item in folder.iterdir():

                    if not item.is_file():
                        continue

                    items.append(
                        {
                            "name": item.stem,
                            "command": str(item),
                            "scope": scope,
                            "source": "Startup Folder",
                            "location": str(folder),
                        }
                    )

            except (OSError, PermissionError):
                continue

        return items

    def get_startup_items(self):
        items = self.get_registry_startup_items() + self.get_startup_folder_items()

        items.sort(key=lambda item: (item["scope"], item["name"].lower()))

        return {"total": len(items), "items": items}


startup_monitor = StartupMonitor()
