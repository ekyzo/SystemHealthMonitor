from fastapi import APIRouter, HTTPException, Query

from app.services.metrics_history_service import metrics_history_service

router = APIRouter(prefix="/api/history", tags=["Metrics History"])


@router.post("/collect")
def collect_metrics_history():

    try:
        return metrics_history_service.save_metrics()

    except Exception as error:

        raise HTTPException(status_code=500, detail=str(error))


@router.get("")
def get_metrics_history(
    time_range: str = Query(default="1h", alias="range", pattern="^(1h|24h|7d|30d)$")
):

    return metrics_history_service.get_metrics_history(time_range)


@router.get("/summary")
def get_metrics_history_summary(
    time_range: str = Query(default="24h", alias="range", pattern="^(1h|24h|7d|30d)$")
):

    return metrics_history_service.get_history_summary(time_range)


@router.get("/chart")
def get_chart_history(
    time_range: str = Query(default="1h", alias="range", pattern="^(1h|24h|7d|30d)$")
):
    try:
        return metrics_history_service.get_chart_history(time_range)
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.delete("/cleanup")
def cleanup_old_metrics():
    try:
        return metrics_history_service.cleanup_old_metrics()
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
