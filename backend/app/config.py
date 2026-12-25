from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _resolve_path(raw: str, default_rel: str) -> Path:
    val = (raw or default_rel).strip()
    path = Path(val)
    if not path.is_absolute():
        path = (BASE_DIR / path).resolve()
    return path


DATABASE_PATH: Path = _resolve_path(
    os.getenv("DATABASE_PATH", ""), "data/purchase_prediction.db"
)
CSV_PATH: Path = _resolve_path(
    os.getenv("CSV_PATH", ""), "../purchase_training_data_1.csv"
)
MODEL_PATH: Path = _resolve_path(
    os.getenv("MODEL_PATH", ""), "artifacts/purchase_model.joblib"
)
SCHEMA_PATH: Path = Path(__file__).resolve().parent / "schema.sql"

CORS_ORIGINS: list[str] = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]
