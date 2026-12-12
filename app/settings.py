import os
import ipaddress


class AppSettings:

    def __init__(self):

        self.APP_HOST = os.getenv("APP_HOST", "127.0.0.1")

        self.APP_PORT = self._get_port()

        self.APP_ENV = os.getenv("APP_ENV", "development").lower()

        self.APP_RELOAD = self.APP_ENV == "development"

        self.LOG_LEVEL = os.getenv("APP_LOG_LEVEL", "INFO").upper()

        self._validate()

    def _get_port(self):

        try:
            port = int(os.getenv("APP_PORT", "8000"))
        except ValueError:
            raise ValueError("APP_PORT must be a valid integer.")

        if not 1 <= port <= 65535:
            raise ValueError("APP_PORT must be between 1 and 65535.")

        return port

    def _validate(self):

        if self.APP_ENV not in ("development", "production"):
            raise ValueError("APP_ENV must be 'development' or 'production'.")

        if self.LOG_LEVEL not in ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"):
            raise ValueError("Invalid APP_LOG_LEVEL.")

        try:
            if not ipaddress.ip_address(self.APP_HOST).is_loopback:
                raise ValueError(
                    "APP_HOST must be a loopback address. "
                    "Only local access is permitted."
                )

        except ValueError as error:
            raise ValueError(
                "APP_HOST must be a valid loopback IP address "
                "such as 127.0.0.1 or ::1."
            ) from error


app_settings = AppSettings()
