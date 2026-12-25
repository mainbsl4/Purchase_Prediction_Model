from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from app.config import MODEL_PATH
from app.database import ensure_customers_loaded, get_connection


NUMERIC_FEATURES = [
    "share_qty",
    "original_price",
    "discount_pct",
    "sales_price",
    "booking_days",
]
CATEGORICAL_FEATURES = ["officer"]


def assign_band(probability_pct: float) -> str:
    if probability_pct >= 60.0:
        return "High"
    if probability_pct >= 40.0:
        return "Medium"
    return "Low"


def build_pipeline() -> Pipeline:
    """Build a leak-free Scikit-learn pipeline handling missingness and categories."""
    numeric_transformer = SimpleImputer(strategy="median", add_indicator=True)
    categorical_transformer = OneHotEncoder(handle_unknown="ignore")

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", numeric_transformer, NUMERIC_FEATURES),
            ("cat", categorical_transformer, CATEGORICAL_FEATURES),
        ]
    )

    classifier = RandomForestClassifier(
        n_estimators=200,
        max_depth=6,
        min_samples_leaf=3,
        random_state=42,
    )

    return Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            ("classifier", classifier),
        ]
    )


def _prepare_features(df: pd.DataFrame) -> pd.DataFrame:
    dates = pd.to_datetime(df["booking_date"], errors="coerce")
    min_date = dates.min()
    booking_days = (dates - min_date).dt.days.astype(float)

    return pd.DataFrame(
        {
            "share_qty": pd.to_numeric(df["share_qty"], errors="coerce"),
            "original_price": pd.to_numeric(df["original_price"], errors="coerce"),
            "discount_pct": pd.to_numeric(df["discount_pct"], errors="coerce"),
            "sales_price": pd.to_numeric(df["sales_price"], errors="coerce"),
            "booking_days": booking_days,
            "officer": df["officer"].fillna("Unassigned").astype(str),
        }
    )


def train_and_evaluate() -> dict[str, Any]:
    """Run 5-fold stratified CV, generate OOF predictions, save joblib & SQLite records."""
    ensure_customers_loaded()

    with get_connection() as conn:
        df = pd.read_sql_query("SELECT * FROM customers", conn)

    if df.empty:
        raise ValueError("No customer records found in database.")

    X = _prepare_features(df)
    y = df["purchased"].astype(int).to_numpy()

    pipeline = build_pipeline()
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    oof_probs = cross_val_predict(
        pipeline, X, y, cv=cv, method="predict_proba"
    )[:, 1]
    oof_preds = (oof_probs >= 0.5).astype(int)

    roc_auc = float(roc_auc_score(y, oof_probs))
    precision = float(precision_score(y, oof_preds, zero_division=0) * 100.0)
    recall = float(recall_score(y, oof_preds, zero_division=0) * 100.0)
    accuracy = float(accuracy_score(y, oof_preds) * 100.0)

    majority_class = int(np.bincount(y).argmax())
    baseline_accuracy = float((y == majority_class).mean() * 100.0)

    tn, fp, fn, tp = (int(v) for v in confusion_matrix(y, oof_preds).ravel())

    pipeline.fit(X, y)
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, MODEL_PATH)

    trained_at = datetime.now(timezone.utc).isoformat()
    total_clients = int(len(df))
    purchased_clients = int((y == 1).sum())
    token_clients = int((y == 0).sum())
    purchase_rate = float((purchased_clients / max(total_clients, 1)) * 100.0)

    token_mask = df["purchased"].astype(int) == 0
    token_df = df.loc[token_mask].copy()
    token_probs_pct = np.round(oof_probs[token_mask] * 100.0, 1)
    token_df["probability"] = token_probs_pct
    token_df["band"] = [assign_band(p) for p in token_probs_pct]

    high_priority_count = int((token_df["band"] == "High").sum())

    pred_rows = [
        (
            str(row["client_id"]),
            str(row["officer"]),
            float(row["sales_price"]),
            float(row["probability"]),
            str(row["band"]),
            str(row["booking_date"]),
            float(row["share_qty"]),
            trained_at,
        )
        for row in token_df.to_dict(orient="records")
    ]

    with get_connection() as conn:
        conn.execute("DELETE FROM predictions")
        conn.executemany(
            """
            INSERT INTO predictions (
                client_id, officer, sales_price, probability,
                band, booking_date, share_qty, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            pred_rows,
        )
        conn.execute(
            """
            INSERT INTO model_runs (
                trained_at, total_clients, purchased_clients, token_clients,
                purchase_rate, roc_auc, precision_score, recall_score,
                accuracy, baseline_accuracy, tn, fp, fn, tp, high_priority_count
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                trained_at,
                total_clients,
                purchased_clients,
                token_clients,
                round(purchase_rate, 1),
                round(roc_auc, 3),
                round(precision, 1),
                round(recall, 1),
                round(accuracy, 1),
                round(baseline_accuracy, 1),
                tn,
                fp,
                fn,
                tp,
                high_priority_count,
            ),
        )
        conn.commit()

    return {
        "total_clients": total_clients,
        "purchased_clients": purchased_clients,
        "token_clients": token_clients,
        "purchase_rate": round(purchase_rate, 1),
        "roc_auc": round(roc_auc, 3),
        "precision": round(precision, 1),
        "recall": round(recall, 1),
        "accuracy": round(accuracy, 1),
        "baseline_accuracy": round(baseline_accuracy, 1),
        "confusion_matrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp},
        "high_priority_count": high_priority_count,
        "trained_at": trained_at,
    }
