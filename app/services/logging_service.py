import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path


class LoggingService:

    PROJECT_ROOT = Path(__file__).resolve().parents[2]
    LOG_DIRECTORY = PROJECT_ROOT / "logs"

    MAX_LOG_SIZE = 5 * 1024 * 1024  # 5 MB
    BACKUP_COUNT = 5

    LOG_FORMAT = "%(asctime)s | %(levelname)-8s | " "%(name)s | %(message)s"

    DATE_FORMAT = "%Y-%m-%d %H:%M:%S"

    @classmethod
    def configure(cls, log_level=logging.INFO):

        cls.LOG_DIRECTORY.mkdir(parents=True, exist_ok=True)

        formatter = logging.Formatter(
            cls.LOG_FORMAT,
            datefmt=cls.DATE_FORMAT,
        )

        # Application log handler
        application_handler = RotatingFileHandler(
            cls.LOG_DIRECTORY / "application.log",
            maxBytes=cls.MAX_LOG_SIZE,
            backupCount=cls.BACKUP_COUNT,
            encoding="utf-8",
        )

        application_handler.setLevel(logging.INFO)
        application_handler.setFormatter(formatter)

        # Error log handler
        error_handler = RotatingFileHandler(
            cls.LOG_DIRECTORY / "error.log",
            maxBytes=cls.MAX_LOG_SIZE,
            backupCount=cls.BACKUP_COUNT,
            encoding="utf-8",
        )

        error_handler.setLevel(logging.ERROR)
        error_handler.setFormatter(formatter)

        # Console handler
        console_handler = logging.StreamHandler()
        console_handler.setLevel(log_level)
        console_handler.setFormatter(formatter)

        # Configure root logger
        root_logger = logging.getLogger()
        root_logger.setLevel(logging.DEBUG)

        # Avoid duplicate handlers if configure() is called again.
        for handler in root_logger.handlers[:]:
            root_logger.removeHandler(handler)
            handler.close()

        root_logger.addHandler(application_handler)
        root_logger.addHandler(error_handler)
        root_logger.addHandler(console_handler)

        logging.info("Application logging initialized.")
        logging.info("Log directory: %s", cls.LOG_DIRECTORY)


logging_service = LoggingService()
