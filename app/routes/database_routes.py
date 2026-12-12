from fastapi import APIRouter, HTTPException, Query

from app.services.database_statistics_service import (
    database_statistics_service,
)

router = APIRouter(
    prefix="/api/database",
    tags=["Database"],
)


@router.get("/statistics")
def get_database_statistics(
    include_integrity: bool = Query(False),
):
    try:
        return database_statistics_service.get_statistics(
            include_integrity=include_integrity
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )
