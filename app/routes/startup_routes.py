from fastapi import APIRouter

from app.services.startup_monitor import startup_monitor

router = APIRouter(prefix="/api/startup", tags=["Startup Applications"])


@router.get("")
def get_startup_applications():
    return startup_monitor.get_startup_items()
