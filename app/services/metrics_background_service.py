import asyncio
import logging
import time

from app.services.metrics_history_service import metrics_history_service
from app.services.alert_monitor import alert_monitor
from app.services.windows_notification_service import (
    send_windows_notification,
)
from app.services.configuration_service import get_configuration
from app.services.network_history_service import network_history_service
from app.database.database import (
    checkpoint_database,
    check_database_integrity,
)
from app.services.database_growth_service import database_growth_service
from app.services.database_maintenance_service import (
    database_maintenance_service,
)
from app.services.process_history_service import process_history_service
from app.services.service_failure_monitor import service_failure_monitor
from app.services.scheduled_report_service import scheduled_report_service

logger = logging.getLogger(__name__)


class MetricsBackgroundService:

    async def run(self):
        logger.info("Metrics background collection started.")

        loop = asyncio.get_running_loop()

        configuration = await asyncio.to_thread(get_configuration)

        collection_interval = configuration["monitoring"]["metrics_interval_seconds"]
        cleanup_interval = configuration["monitoring"]["cleanup_interval_hours"] * 3600

        next_cleanup = loop.time() + cleanup_interval

        integrity_check_interval = (
            configuration["monitoring"]["database_integrity_check_interval_hours"]
            * 3600
        )

        next_integrity_check = loop.time() + integrity_check_interval

        network_check_interval = configuration["monitoring"][
            "network_check_interval_seconds"
        ]

        next_network_check = loop.time()

        # Database storage snapshot: collect immediately, then every 24 hours.
        database_snapshot_interval = 24 * 60 * 60
        next_database_snapshot = loop.time()

        # Scheduled report retention cleanup
        report_cleanup_interval = 24 * 60 * 60
        next_report_cleanup = time.monotonic()

        next_process_history = 0
        process_history_interval = 60

        next_service_check = 0
        service_check_interval = 30

        next_report_check = time.monotonic()

        while True:

            try:
                result = await asyncio.to_thread(metrics_history_service.save_metrics)

                logger.info(
                    "Metrics collected successfully. Record ID: %s",
                    result["record_id"],
                )

            except Exception:
                logger.exception("Failed to collect system metrics.")

            try:
                alert_result = await asyncio.to_thread(alert_monitor.monitor_system)

                for result in alert_result["results"]:

                    if result["action"] == "created":

                        logger.warning(
                            "New %s alert created. ID: %s",
                            result["source"],
                            result.get("alert_id"),
                        )

                        notification_sent = await asyncio.to_thread(
                            send_windows_notification,
                            result["title"],
                            result["message"],
                            result["severity"],
                            result["source"],
                        )

                        if notification_sent:
                            logger.info(
                                "Windows notification sent for %s alert.",
                                result["source"],
                            )

                    elif result["action"] == "resolved":

                        logger.info(
                            "%s alert automatically resolved.",
                            result["source"],
                        )

                    elif result["action"] == "updated":

                        logger.warning(
                            "%s alert updated. ID: %s",
                            result["source"],
                            result["alert_id"],
                        )

                        if result.get("severity_increased"):

                            logger.warning(
                                "%s alert severity increased: %s -> %s",
                                result["source"],
                                result["previous_severity"],
                                result["severity"],
                            )

                            notification_sent = await asyncio.to_thread(
                                send_windows_notification,
                                result["title"],
                                result["message"],
                                result["severity"],
                                result["source"],
                            )

                            if notification_sent:
                                logger.info(
                                    "Windows severity upgrade notification sent for %s.",
                                    result["source"],
                                )

            except Exception:
                logger.exception("Failed to monitor system alerts.")

            # Check whether monitoring settings have changed.
            try:
                configuration = await asyncio.to_thread(get_configuration)

                new_collection_interval = configuration["monitoring"][
                    "metrics_interval_seconds"
                ]

                new_cleanup_interval = (
                    configuration["monitoring"]["cleanup_interval_hours"] * 3600
                )

                if new_collection_interval != collection_interval:
                    collection_interval = new_collection_interval

                    logger.info(
                        "Metrics collection interval changed to %s seconds.",
                        collection_interval,
                    )

                if new_cleanup_interval != cleanup_interval:
                    cleanup_interval = new_cleanup_interval
                    next_cleanup = loop.time() + cleanup_interval

                    logger.info(
                        "Database cleanup interval changed to %s hours.",
                        cleanup_interval // 3600,
                    )

                new_network_check_interval = configuration["monitoring"][
                    "network_check_interval_seconds"
                ]

                if new_network_check_interval != network_check_interval:
                    network_check_interval = new_network_check_interval
                    next_network_check = loop.time() + network_check_interval

                    logger.info(
                        "Network connectivity check interval changed to %s seconds.",
                        network_check_interval,
                    )

                new_integrity_check_interval = (
                    configuration["monitoring"][
                        "database_integrity_check_interval_hours"
                    ]
                    * 3600
                )

                if new_integrity_check_interval != integrity_check_interval:
                    integrity_check_interval = new_integrity_check_interval
                    next_integrity_check = loop.time() + integrity_check_interval

                    logger.info(
                        "Database integrity check interval changed to %s hours.",
                        integrity_check_interval // 3600,
                    )

            except Exception:
                logger.exception("Failed to reload application configuration.")

            # Scheduled network connectivity collection.
            if loop.time() >= next_network_check:

                try:
                    network_result = await asyncio.to_thread(
                        network_history_service.save_connectivity_check
                    )

                    connectivity = network_result["connectivity"]

                    logger.info(
                        "Network connectivity check saved. "
                        "Record ID: %s | Status: %s | Latency: %s ms | Success rate: %s%%",
                        network_result["record_id"],
                        connectivity["internet_status"],
                        connectivity["connection_latency_ms"],
                        connectivity["connection_success_rate_percent"],
                    )

                except Exception:
                    logger.exception("Failed to collect network connectivity history.")

                next_network_check = loop.time() + network_check_interval

            # Scheduled historical data cleanup.
            if loop.time() >= next_cleanup:

                try:
                    configuration = await asyncio.to_thread(get_configuration)

                    retention_days = configuration["history"]["retention_days"]

                    cleanup_start = time.perf_counter()

                    try:
                        cleanup_result = await asyncio.to_thread(
                            metrics_history_service.cleanup_old_metrics,
                            retention_days,
                        )

                        cleanup_duration = (time.perf_counter() - cleanup_start) * 1000

                        await asyncio.to_thread(
                            database_maintenance_service.save_maintenance_record,
                            "Historical Data Cleanup",
                            "Success",
                            (
                                f"Metrics deleted: {cleanup_result['deleted_metrics']}; "
                                f"Network checks deleted: {cleanup_result['deleted_network_checks']}; "
                                f"Retention: {retention_days} days"
                            ),
                            cleanup_duration,
                        )

                    except Exception as error:

                        await asyncio.to_thread(
                            database_maintenance_service.save_maintenance_record,
                            "Historical Data Cleanup",
                            "Failed",
                            str(error),
                            (time.perf_counter() - cleanup_start) * 1000,
                        )

                        raise

                    checkpoint_start = time.perf_counter()

                    try:
                        checkpoint_result = await asyncio.to_thread(checkpoint_database)

                        await asyncio.to_thread(
                            database_maintenance_service.save_maintenance_record,
                            "WAL Checkpoint",
                            "Success",
                            (
                                f"Busy: {checkpoint_result['busy']}; "
                                f"WAL frames: {checkpoint_result['log_frames']}; "
                                f"Checkpointed frames: {checkpoint_result['checkpointed_frames']}"
                            ),
                            (time.perf_counter() - checkpoint_start) * 1000,
                        )

                    except Exception as error:

                        await asyncio.to_thread(
                            database_maintenance_service.save_maintenance_record,
                            "WAL Checkpoint",
                            "Failed",
                            str(error),
                            (time.perf_counter() - checkpoint_start) * 1000,
                        )

                        raise

                    logger.info(
                        "SQLite WAL checkpoint completed. "
                        "Busy: %s | WAL frames: %s | "
                        "Checkpointed frames: %s",
                        checkpoint_result["busy"],
                        checkpoint_result["log_frames"],
                        checkpoint_result["checkpointed_frames"],
                    )

                    logger.info(
                        "Historical data cleanup completed. "
                        "Metrics deleted: %s | Network checks deleted: %s | "
                        "Total deleted: %s | Retention: %s days",
                        cleanup_result["deleted_metrics"],
                        cleanup_result["deleted_network_checks"],
                        cleanup_result["total_deleted"],
                        retention_days,
                    )

                except Exception:
                    logger.exception("Failed to clean up historical metrics.")

                next_cleanup = loop.time() + cleanup_interval

                # Scheduled database integrity check.

            # Scheduled database integrity check.
            if loop.time() >= next_integrity_check:

                integrity_start = time.perf_counter()

                try:
                    integrity_result = await asyncio.to_thread(check_database_integrity)

                    integrity_duration = (time.perf_counter() - integrity_start) * 1000

                    await asyncio.to_thread(
                        database_maintenance_service.save_maintenance_record,
                        "Database Integrity Check",
                        "Success" if integrity_result["healthy"] else "Failed",
                        "; ".join(integrity_result["messages"]),
                        integrity_duration,
                    )

                    if integrity_result["healthy"]:
                        logger.info(
                            "Database integrity check passed: %s",
                            integrity_result["status"],
                        )
                    else:
                        logger.error(
                            "Database integrity check failed: %s",
                            integrity_result["messages"],
                        )

                except Exception as error:

                    logger.exception("Failed to perform database integrity check.")

                    try:
                        await asyncio.to_thread(
                            database_maintenance_service.save_maintenance_record,
                            "Database Integrity Check",
                            "Failed",
                            str(error),
                            (time.perf_counter() - integrity_start) * 1000,
                        )
                    except Exception:
                        logger.exception(
                            "Failed to record database integrity check failure."
                        )

                next_integrity_check = loop.time() + integrity_check_interval

            # Scheduled database storage snapshot.
            if loop.time() >= next_database_snapshot:

                try:
                    snapshot_result = await asyncio.to_thread(
                        database_growth_service.save_storage_snapshot
                    )

                    logger.info(
                        "Database storage snapshot saved. "
                        "Record ID: %s | Total size: %.2f MB",
                        snapshot_result["record_id"],
                        snapshot_result["total_size_bytes"] / (1024**2),
                    )

                except Exception:
                    logger.exception("Failed to save database storage snapshot.")

                next_database_snapshot = loop.time() + database_snapshot_interval

            if time.monotonic() >= next_process_history:
                try:
                    result = await asyncio.to_thread(
                        process_history_service.collect_and_save_process_metrics
                    )

                    logging.info(
                        "Process history collection completed: %s records saved.",
                        result["records_saved"],
                    )

                except Exception:
                    logging.exception("Process history collection failed.")

                next_process_history = time.monotonic() + process_history_interval

            if time.monotonic() >= next_service_check:
                try:
                    result = await asyncio.to_thread(
                        service_failure_monitor.collect_service_states
                    )

                    logging.info(
                        "Windows service monitoring: %s checked, %s events detected.",
                        result["services_checked"],
                        result["events_detected"],
                    )

                    if not result["success"]:
                        logging.warning(
                            "Windows service monitoring failed: %s",
                            result.get("message"),
                        )

                except Exception:
                    logging.exception("Windows service monitoring failed.")

                next_service_check = time.monotonic() + service_check_interval

            # Scheduled daily and weekly system reports
            if time.monotonic() >= next_report_check:
                next_report_check = time.monotonic() + 60

                try:
                    scheduled_reports = await asyncio.to_thread(
                        scheduled_report_service.run_due_reports
                    )

                    for report in scheduled_reports:
                        logging.info(
                            "Scheduled %s report generated: %s",
                            report["report_type"],
                            report["filename"],
                        )

                except Exception:
                    logging.exception("Scheduled report processing failed.")

            # Scheduled report retention cleanup
            if time.monotonic() >= next_report_cleanup:
                next_report_cleanup = time.monotonic() + report_cleanup_interval

                try:
                    cleanup_result = await asyncio.to_thread(
                        scheduled_report_service.cleanup_old_reports,
                        90,
                    )

                    logger.info(
                        "Scheduled report cleanup completed: "
                        "%s reports deleted, %s MB reclaimed.",
                        cleanup_result["deleted_reports"],
                        cleanup_result["reclaimed_mb"],
                    )

                except Exception:
                    logger.exception("Scheduled report cleanup failed.")

            await asyncio.sleep(collection_interval)


metrics_background_service = MetricsBackgroundService()
