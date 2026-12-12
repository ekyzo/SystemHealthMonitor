from fastapi import APIRouter, Query

from app.services.service_failure_monitor import service_failure_monitor

router = APIRouter(
    prefix="/api/services",
    tags=["Service Failure Detection"],
)


@router.get("/events")
def get_service_events(
    limit: int = Query(default=100, ge=1, le=500),
):
    return service_failure_monitor.get_service_events(limit)
