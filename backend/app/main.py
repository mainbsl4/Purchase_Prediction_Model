from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import CORS_ORIGINS
from app.database import ensure_customers_loaded, get_connection, init_db
from app.ml import train_and_evaluate
from app.routers.prediction import router as prediction_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    ensure_customers_loaded()
    with get_connection() as conn:
        run_count = conn.execute("SELECT COUNT(*) FROM model_runs").fetchone()[0]
    if run_count == 0:
        train_and_evaluate()
    yield


app = FastAPI(
    title="Purchase Prediction API",
    description="FastAPI + Scikit-learn + SQLite backend for token client conversion prediction.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(prediction_router)


@app.get("/")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "purchase-prediction-api"}
