from fastapi import APIRouter, HTTPException, Query

from app.services.database_growth_service import (
    database_growth_service,
)

router = APIRouter(
    prefix="/api/database/growth",
    tags=["Database Growth"],
)


@router.get("")
def get_database_growth(
    days: int = Query(30, ge=1, le=365),
):
    try:
        return database_growth_service.get_storage_history(days)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )


@router.post("/snapshot")
def create_database_snapshot():
    try:
        return database_growth_service.save_storage_snapshot()

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )
