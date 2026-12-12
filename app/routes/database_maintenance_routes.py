from fastapi import APIRouter, HTTPException, Query

from app.services.database_maintenance_service import (
    database_maintenance_service,
)

router = APIRouter(
    prefix="/api/database/maintenance",
    tags=["Database Maintenance"],
)


@router.get("")
def get_maintenance_history(
    limit: int = Query(100, ge=1, le=500),
):
    try:
        return database_maintenance_service.get_maintenance_history(limit)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )
