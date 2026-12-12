from fastapi import APIRouter

from app.services.health_diagnostics import health_diagnostics

router = APIRouter(prefix="/api/diagnostics", tags=["System Diagnostics"])


@router.get("")
def get_system_diagnostics():
    return health_diagnostics.get_diagnostics()
