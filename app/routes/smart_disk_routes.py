from fastapi import APIRouter


from app.services.smart_disk_monitor import get_smart_disk_health

router = APIRouter(
    prefix="/api/disk",
    tags=["SMART Disk Health"],
)


@router.get("/smart")
def get_smart_disk_health_endpoint():
    return get_smart_disk_health()
