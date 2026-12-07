"""TANDEM FastAPI application entrypoint."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import auth, dashboard, datasets
from app.core.config import get_settings
from app.core.database import init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize required directories and database schema safely on startup."""
    settings = get_settings()
    settings.ensure_directories()
    init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()

    application = FastAPI(
        title="TANDEM API",
        description=(
            "Temporal Analysis of Network Data for Early Malicious Activity Prediction — "
            "Phase 1 (Module 01: Authentication & Module 02: Network Dataset Management)."
        ),
        version=settings.APP_VERSION,
        lifespan=lifespan,
        docs_url="/api/docs",
        redoc_url="/api/redoc",
        openapi_url="/api/openapi.json",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept"],
    )

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError):
        errors = []
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
            msg = err.get("msg", "Invalid input")
            # Strip Pydantic's "Value error, " prefix for clean UI messages
            if msg.startswith("Value error, "):
                msg = msg.removeprefix("Value error, ")
            errors.append({"field": loc or "request", "message": msg})
        first_message = errors[0]["message"] if errors else "Validation error."
        return JSONResponse(
            status_code=422,
            content={"detail": first_message, "errors": errors},
        )

    @application.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
            headers=exc.headers,
        )

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, _exc: Exception):
        # Never leak stack traces or internal server paths
        return JSONResponse(
            status_code=500,
            content={"detail": "An unexpected internal server error occurred."},
        )

    @application.get("/api/health", tags=["System"])
    def health_check():
        return {
            "status": "ok",
            "service": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "phase": "Phase 1 (Modules 01 & 02)",
        }

    application.include_router(auth.router, prefix="/api")
    application.include_router(datasets.router, prefix="/api")
    application.include_router(dashboard.router, prefix="/api")

    return application


app = create_app()
