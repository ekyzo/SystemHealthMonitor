from io import BytesIO

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse

from app.services.report_generation_service import (
    report_generation_service,
)

from pathlib import Path
from fastapi.responses import FileResponse
from app.services.scheduled_report_service import scheduled_report_service

router = APIRouter(
    prefix="/api/reports",
    tags=["System Reports"],
)


@router.get("/preview")
def preview_report(
    hours: int = Query(default=24, description="Report period in hours"),
):
    try:
        report = report_generation_service.generate_report(hours)

        return {
            "success": True,
            "metadata": report["metadata"],
            "current_system": report["current_system"],
            "database_storage": report["database_storage"],
            "historical_summary": {
                table_name: {
                    "record_count": table_data["record_count"],
                    "error": table_data.get("error"),
                }
                for table_name, table_data in report["historical_data"].items()
            },
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate report: {str(error)}",
        )


@router.get("/export")
def export_report(
    hours: int = Query(default=24, description="Report period in hours"),
):
    try:
        csv_content = report_generation_service.export_report_csv(hours)

        filename = f"system_health_report_{hours}h.csv"

        return StreamingResponse(
            BytesIO(csv_content.encode("utf-8-sig")),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to export report: {str(error)}",
        )


@router.get("/scheduled")
def get_scheduled_reports(limit: int = Query(default=100, ge=1, le=500)):
    try:
        reports = scheduled_report_service.get_generated_reports(limit)

        return {
            "success": True,
            "total": len(reports),
            "reports": reports,
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve scheduled reports: {str(error)}",
        )


@router.get("/scheduled/{filename}/download")
def download_scheduled_report(filename: str):
    if (
        Path(filename).name != filename
        or not filename.endswith(".csv")
        or not (
            filename.startswith("daily_system_report_")
            or filename.startswith("weekly_system_report_")
        )
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid report filename.",
        )

    report_path = (scheduled_report_service.REPORT_DIRECTORY / filename).resolve()

    report_directory = scheduled_report_service.REPORT_DIRECTORY.resolve()

    if report_path.parent != report_directory or not report_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Scheduled report not found.",
        )

    return FileResponse(
        path=report_path,
        media_type="text/csv",
        filename=filename,
    )
