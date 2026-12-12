import uvicorn

from app.settings import app_settings

if __name__ == "__main__":

    uvicorn.run(
        "main:app",
        host=app_settings.APP_HOST,
        port=app_settings.APP_PORT,
        reload=app_settings.APP_RELOAD,
        log_level=app_settings.LOG_LEVEL.lower(),
    )
