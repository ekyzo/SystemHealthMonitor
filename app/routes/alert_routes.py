from fastapi import APIRouter, HTTPException, Query

from app.services.alert_monitor import alert_monitor

router = APIRouter(prefix="/api/alerts", tags=["System Alerts"])


@router.get("")
def get_alerts(
    status: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
):
    try:
        return alert_monitor.get_alerts(status=status, severity=severity, limit=limit)
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/summary")
def get_alert_summary():
    try:
        return alert_monitor.get_alert_summary()
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.patch("/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int):
    try:
        result = alert_monitor.update_alert_status(alert_id, "acknowledged")

        if not result["success"]:
            raise HTTPException(status_code=404, detail=result["message"])

        return result

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.patch("/{alert_id}/resolve")
def resolve_alert(alert_id: int):
    try:
        result = alert_monitor.update_alert_status(alert_id, "resolved")

        if not result["success"]:
            raise HTTPException(status_code=404, detail=result["message"])

        return result

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
