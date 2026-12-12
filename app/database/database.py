import sqlite3

from pathlib import Path
from contextlib import contextmanager

# ==========================================
# DATABASE CONFIGURATION
# ==========================================

PROJECT_ROOT = Path(__file__).resolve().parents[2]

DATABASE_DIRECTORY = PROJECT_ROOT / "data"

DATABASE_PATH = DATABASE_DIRECTORY / "system_health.db"


# ==========================================
# DATABASE CONNECTION
# ==========================================


@contextmanager
def get_database_connection():

    DATABASE_DIRECTORY.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH, timeout=10)

    connection.row_factory = sqlite3.Row

    try:

        yield connection

        connection.commit()

    except Exception:

        connection.rollback()

        raise

    finally:

        connection.close()


def enable_database_wal():
    DATABASE_DIRECTORY.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH, timeout=10)

    try:
        connection.execute("PRAGMA journal_mode=WAL")
    finally:
        connection.close()


def checkpoint_database():
    DATABASE_DIRECTORY.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH, timeout=10)

    try:
        result = connection.execute("PRAGMA wal_checkpoint(PASSIVE)").fetchone()

        return {
            "success": True,
            "busy": result[0],
            "log_frames": result[1],
            "checkpointed_frames": result[2],
        }

    finally:
        connection.close()


def check_database_integrity():
    DATABASE_DIRECTORY.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH, timeout=10)

    try:
        results = connection.execute("PRAGMA integrity_check").fetchall()

        messages = [row[0] for row in results]

        is_healthy = messages == ["ok"]

        return {
            "success": True,
            "healthy": is_healthy,
            "status": "Healthy" if is_healthy else "Corruption detected",
            "messages": messages,
        }

    finally:
        connection.close()


def get_database_size():
    DATABASE_DIRECTORY.mkdir(parents=True, exist_ok=True)

    wal_path = Path(f"{DATABASE_PATH}-wal")
    shm_path = Path(f"{DATABASE_PATH}-shm")

    database_size = DATABASE_PATH.stat().st_size if DATABASE_PATH.exists() else 0

    wal_size = wal_path.stat().st_size if wal_path.exists() else 0

    shm_size = shm_path.stat().st_size if shm_path.exists() else 0

    total_size = database_size + wal_size + shm_size

    return {
        "success": True,
        "database_size_bytes": database_size,
        "wal_size_bytes": wal_size,
        "shm_size_bytes": shm_size,
        "total_size_bytes": total_size,
        "database_size_mb": round(database_size / (1024**2), 2),
        "wal_size_mb": round(wal_size / (1024**2), 2),
        "shm_size_mb": round(shm_size / (1024**2), 2),
        "total_size_mb": round(total_size / (1024**2), 2),
    }


# ==========================================
# DATABASE INITIALIZATION
# ==========================================


def initialize_database():

    enable_database_wal()

    with get_database_connection() as connection:

        connection.execute("""
            CREATE TABLE IF NOT EXISTS metrics_history (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                timestamp TEXT NOT NULL,

                cpu_usage REAL NOT NULL,

                memory_usage REAL NOT NULL,

                disk_usage REAL NOT NULL,

                upload_mbps REAL NOT NULL,

                download_mbps REAL NOT NULL

            )
        """)

        # Add disk I/O columns to existing databases.
        existing_columns = {
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(metrics_history)"
            ).fetchall()
        }

        if "read_mbps" not in existing_columns:
            connection.execute("""
                ALTER TABLE metrics_history
                ADD COLUMN read_mbps REAL NOT NULL DEFAULT 0
            """)

        if "write_mbps" not in existing_columns:
            connection.execute("""
                ALTER TABLE metrics_history
                ADD COLUMN write_mbps REAL NOT NULL DEFAULT 0
            """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_metrics_timestamp
            ON metrics_history(timestamp)
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS system_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                severity TEXT NOT NULL,
                source TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                metric_value REAL,
                threshold_value REAL,
                status TEXT NOT NULL DEFAULT 'active',
                acknowledged_at TEXT,
                resolved_at TEXT
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_alerts_timestamp
            ON system_alerts(timestamp)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_alerts_status
            ON system_alerts(status)
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS network_connectivity_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                dns_status TEXT NOT NULL,
                internet_status TEXT NOT NULL,
                connection_latency_ms REAL,
                connection_attempts INTEGER NOT NULL,
                successful_attempts INTEGER NOT NULL,
                failed_attempts INTEGER NOT NULL,
                connection_success_rate_percent REAL NOT NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_network_connectivity_timestamp
            ON network_connectivity_history(timestamp)
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS database_size_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                database_size_bytes INTEGER NOT NULL,
                wal_size_bytes INTEGER NOT NULL,
                shm_size_bytes INTEGER NOT NULL,
                total_size_bytes INTEGER NOT NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_database_size_history_timestamp
            ON database_size_history(timestamp);
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS database_maintenance_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                operation TEXT NOT NULL,
                status TEXT NOT NULL,
                details TEXT,
                duration_ms REAL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_database_maintenance_timestamp
            ON database_maintenance_history(timestamp);
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS process_metrics_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                pid INTEGER NOT NULL,
                process_name TEXT NOT NULL,
                process_start_time REAL,
                cpu_percent REAL,
                memory_mb REAL,
                memory_percent REAL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_process_metrics_timestamp
            ON process_metrics_history(timestamp);
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_process_metrics_name_timestamp
            ON process_metrics_history(process_name, timestamp);
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS windows_service_states (
                service_name TEXT PRIMARY KEY,
                display_name TEXT,
                current_status TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS windows_service_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                service_name TEXT NOT NULL,
                display_name TEXT,
                event_type TEXT NOT NULL,
                previous_status TEXT,
                current_status TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_service_events_timestamp
            ON windows_service_events(timestamp);
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_service_events_name
            ON windows_service_events(service_name, timestamp);
        """)

    print(f"Database initialized: {DATABASE_PATH}")
