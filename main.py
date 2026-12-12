import logging
import asyncio

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi import HTTPException
from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from pydantic import BaseModel
from typing import Literal

from contextlib import asynccontextmanager
from app.services.system_collector import collect_system_metrics
from app.services.process_monitor import get_process_info
from app.database.database import initialize_database

from app.services.network_monitor import network_monitor
from app.services.process_network_monitor import process_network_monitor
from app.services.windows_service_monitor import windows_service_monitor
from app.services.event_log_monitor import event_log_monitor
from app.services.disk_monitor import disk_monitor
from app.services.hardware_monitor import hardware_monitor
from app.services.metrics_background_service import metrics_background_service
from app.services.logging_service import logging_service

from app.routes.startup_routes import router as startup_router
from app.routes.health_routes import router as health_router
from app.routes.history_routes import router as history_router
from app.routes.alert_routes import router as alert_router
from app.routes.notification_routes import router as notification_router
from app.routes.configuration_routes import router as configuration_router
from app.routes.network_history_routes import router as network_history_router
from app.routes.database_routes import router as database_router
from app.routes.database_growth_routes import router as database_growth_router
from app.routes.database_maintenance_routes import (
    router as database_maintenance_router,
)
from app.routes.smart_disk_routes import router as smart_disk_router
from app.routes.process_history_routes import router as process_history_router
from app.routes.service_failure_routes import router as service_failure_router
from app.routes.report_routes import router as report_router


@asynccontextmanager
async def lifespan(app: FastAPI):

    # Initialize application logging first.
    logging_service.configure()

    logger = logging.getLogger(__name__)

    metrics_task = None

    try:
        logger.info("System Health Monitor starting.")

        # Initialize database.
        initialize_database()
        logger.info("Database initialized successfully.")

        # Start background monitoring.
        metrics_task = asyncio.create_task(metrics_background_service.run())

        logger.info("Metrics background service started.")
        logger.info("System Health Monitor started successfully.")

        yield

    except Exception:
        logger.exception("Application lifecycle encountered an error.")
        raise

    finally:
        # Application shutdown.
        logger.info("System Health Monitor shutting down.")

        if metrics_task is not None:
            metrics_task.cancel()

            try:
                await metrics_task

            except asyncio.CancelledError:
                logger.info("Metrics background service stopped.")

            except Exception:
                logger.exception("Metrics background service failed during shutdown.")

        logger.info("System Health Monitor shutdown complete.")


app = FastAPI(
    title="System Health Monitor",
    description="Windows System Monitoring Application",
    version="1.0.0",
    lifespan=lifespan,
)


logger = logging.getLogger(__name__)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request,
    exception: RequestValidationError,
):
    logger.warning(
        "Request validation failed: %s %s | Errors: %s",
        request.method,
        request.url.path,
        exception.errors(),
    )

    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "message": "Request validation failed.",
            "errors": exception.errors(),
        },
    )


@app.exception_handler(Exception)
async def global_exception_handler(
    request: Request,
    exception: Exception,
):
    logger.exception(
        "Unhandled application error: %s %s",
        request.method,
        request.url.path,
    )

    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "message": "An unexpected internal server error occurred.",
        },
    )


app.mount("/static", StaticFiles(directory="frontend"), name="static")

app.include_router(service_failure_router)


@app.get("/")
def home():
    return FileResponse("frontend/index.html")


@app.get("/api/system")
def system_metrics():
    return collect_system_metrics()


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/api/processes")
def process_metrics():
    return get_process_info()


@app.get("/api/network")
def network_metrics():
    return network_monitor.get_network_info()


@app.get("/api/network/diagnostics")
def network_diagnostics():
    return network_monitor.get_connectivity_status()


@app.get("/api/network/configuration")
def network_configuration():
    return network_monitor.get_network_configuration()


@app.get("/api/processes/network")
def process_network_metrics():
    return {"processes": process_network_monitor.get_process_network_usage()}


class ServiceActionRequest(BaseModel):
    action: Literal["start", "stop"]


@app.get("/api/services")
def get_windows_services():
    return {"services": windows_service_monitor.get_services()}


@app.post("/api/services/{service_name}/action")
def control_windows_service(service_name: str, request: ServiceActionRequest):
    result = windows_service_monitor.control_service(
        service_name, request.action.lower()
    )

    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["message"])

    return result


@app.get("/api/services/{service_name}")
def get_windows_service(service_name: str):
    service = windows_service_monitor.get_service(service_name)

    if service is None:
        raise HTTPException(status_code=404, detail="Windows service not found.")

    return service


@app.get("/api/events")
def get_windows_events(
    log_name: str = "Application", event_type: str = "all", limit: int = 100
):
    try:
        return event_log_monitor.get_events(
            log_name=log_name, event_type=event_type, limit=limit
        )

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error))


@app.get("/api/disk")
def get_disk_metrics():
    try:
        return disk_monitor.get_disk_metrics()

    except Exception as error:
        raise HTTPException(
            status_code=500, detail=f"Failed to retrieve disk metrics: {str(error)}"
        )


@app.get("/api/hardware")
def get_hardware_metrics():
    try:
        return hardware_monitor.get_hardware_metrics()

    except Exception as error:
        raise HTTPException(
            status_code=500, detail=f"Failed to retrieve hardware metrics: {str(error)}"
        )


app.include_router(startup_router)
app.include_router(health_router)
app.include_router(history_router)
app.include_router(alert_router)
app.include_router(notification_router)
app.include_router(configuration_router)
app.include_router(network_history_router)
app.include_router(database_router)
app.include_router(database_growth_router)
app.include_router(database_maintenance_router)
app.include_router(smart_disk_router)
app.include_router(process_history_router)
app.include_router(report_router)
