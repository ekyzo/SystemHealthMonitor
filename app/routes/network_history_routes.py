from fastapi import APIRouter, HTTPException, Query

from app.services.network_history_service import network_history_service

router = APIRouter(
    prefix="/api/network/history",
    tags=["Network History"],
)


@router.get("")
def get_network_connectivity_history(
    time_range: str = Query("1h", pattern="^(1h|24h|7d|30d)$"),
):
    try:
        return network_history_service.get_connectivity_history(time_range)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )


@router.get("/summary")
def get_network_connectivity_summary(
    time_range: str = Query("1h", pattern="^(1h|24h|7d|30d)$"),
):
    try:
        return network_history_service.get_connectivity_summary(time_range)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )
