import contextvars
import datetime
import json
import logging
import sys
import time
import uuid

from fastapi import Request, Response
from fastapi.responses import PlainTextResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest
from starlette.middleware.base import BaseHTTPMiddleware

TRACE_ID_CTX: contextvars.ContextVar[str] = contextvars.ContextVar("trace_id", default="-")

HTTP_REQUESTS_TOTAL = Counter(
    "cassidrive_http_requests_total",
    "Total HTTP requests by method, path, and status code",
    ["method", "path", "status"],
)

HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "cassidrive_http_request_duration_seconds",
    "HTTP request duration in seconds",
    ["method", "path"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 15.0),
)

PREVIEW_CACHE_EVENTS_TOTAL = Counter(
    "cassidrive_preview_cache_events_total",
    "Preview and spreadsheet cache outcomes",
    ["kind", "result"],
)


def emit_json_log(level: str, message: str, trace_id: str | None = None, **extra) -> None:
    payload = {
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "level": level.upper(),
        "message": message,
        "trace_id": trace_id or TRACE_ID_CTX.get("-"),
    }
    if extra:
        payload.update(extra)
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()


class JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "level": record.levelname,
            "message": record.getMessage(),
            "trace_id": TRACE_ID_CTX.get("-"),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def configure_json_logging() -> None:
    formatter = JsonLogFormatter()
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(formatter)

    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(handler)
    root.setLevel(logging.INFO)

    for name in ("uvicorn", "uvicorn.error", "uvicorn.access", "cassidrive.http"):
        lg = logging.getLogger(name)
        lg.handlers.clear()
        lg.propagate = True
        lg.setLevel(logging.INFO)


class ObservabilityMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        trace_id = request.headers.get("X-Trace-Id") or uuid.uuid4().hex[:16]
        token = TRACE_ID_CTX.set(trace_id)
        start = time.perf_counter()
        route_path = request.url.path

        emit_json_log(
            "INFO",
            "request_started",
            trace_id=trace_id,
            method=request.method,
            path=route_path,
        )

        try:
            response = await call_next(request)
        except Exception as exc:
            duration = time.perf_counter() - start
            HTTP_REQUESTS_TOTAL.labels(request.method, route_path, "500").inc()
            HTTP_REQUEST_DURATION_SECONDS.labels(request.method, route_path).observe(duration)
            emit_json_log(
                "ERROR",
                "request_failed",
                trace_id=trace_id,
                method=request.method,
                path=route_path,
                duration_ms=round(duration * 1000, 2),
                error=str(exc),
            )
            TRACE_ID_CTX.reset(token)
            raise

        duration = time.perf_counter() - start
        status = str(response.status_code)
        if route_path != "/metrics":
            HTTP_REQUESTS_TOTAL.labels(request.method, route_path, status).inc()
            HTTP_REQUEST_DURATION_SECONDS.labels(request.method, route_path).observe(duration)
            emit_json_log(
                "INFO",
                "request_completed",
                trace_id=trace_id,
                method=request.method,
                path=route_path,
                status=response.status_code,
                duration_ms=round(duration * 1000, 2),
            )

        response.headers["X-Trace-Id"] = trace_id
        TRACE_ID_CTX.reset(token)
        return response


def metrics_response() -> Response:
    return PlainTextResponse(
        generate_latest().decode("utf-8"),
        media_type=CONTENT_TYPE_LATEST,
    )
