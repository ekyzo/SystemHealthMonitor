from fastapi import APIRouter, Query

from app.services.process_history_service import process_history_service

router = APIRouter(
    prefix="/api/processes",
    tags=["Process History"],
)


@router.get("/history")
def get_process_history(
    hours: int = Query(default=1, ge=1, le=720),
    process_name: str | None = None,
):
    return process_history_service.get_process_history(
        hours=hours,
        process_name=process_name,
    )
