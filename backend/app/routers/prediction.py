from __future__ import annotations

from typing import Any

import pandas as pd
from fastapi import APIRouter, HTTPException

from app.database import get_connection
from app.ml import train_and_evaluate
from app.schemas import (
    AnalyticsResponse,
    MetricsResponse,
    PredictionsResponse,
    TrainResponse,
)

router = APIRouter()


@router.post("/train", response_model=TrainResponse)
def post_train() -> dict[str, Any]:
    metrics = train_and_evaluate()
    return {
        "status": "success",
        "message": (
            f"Model trained successfully — ROC AUC: {metrics['roc_auc']:.3f} "
            f"({metrics['high_priority_count']} High priority token clients)."
        ),
        "metrics": metrics,
        "trained_at": metrics["trained_at"],
    }


@router.get("/metrics", response_model=MetricsResponse)
def get_metrics() -> dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM model_runs ORDER BY id DESC LIMIT 1"
        ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="No model run found. Trigger POST /train first.",
        )

    return {
        "total_clients": row["total_clients"],
        "purchased_clients": row["purchased_clients"],
        "token_clients": row["token_clients"],
        "purchase_rate": row["purchase_rate"],
        "roc_auc": row["roc_auc"],
        "precision": row["precision_score"],
        "recall": row["recall_score"],
        "accuracy": row["accuracy"],
        "baseline_accuracy": row["baseline_accuracy"],
        "confusion_matrix": {
            "tn": row["tn"],
            "fp": row["fp"],
            "fn": row["fn"],
            "tp": row["tp"],
        },
        "high_priority_count": row["high_priority_count"],
        "trained_at": row["trained_at"],
    }


@router.get("/predictions", response_model=PredictionsResponse)
def get_predictions() -> dict[str, Any]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT client_id, officer, sales_price, probability, band, booking_date, share_qty
            FROM predictions
            ORDER BY probability DESC, client_id ASC
            """
        ).fetchall()

    predictions = [
        {
            "client_id": row["client_id"],
            "officer": row["officer"],
            "sales_price": row["sales_price"],
            "probability": row["probability"],
            "band": row["band"],
            "booking_date": row["booking_date"],
            "share_qty": row["share_qty"],
        }
        for row in rows
    ]

    high_count = sum(1 for p in predictions if p["band"] == "High")
    medium_count = sum(1 for p in predictions if p["band"] == "Medium")
    low_count = sum(1 for p in predictions if p["band"] == "Low")

    return {
        "predictions": predictions,
        "total_token_clients": len(predictions),
        "high_count": high_count,
        "medium_count": medium_count,
        "low_count": low_count,
    }


@router.get("/analytics", response_model=AnalyticsResponse)
def get_analytics() -> dict[str, Any]:
    with get_connection() as conn:
        df = pd.read_sql_query("SELECT * FROM customers", conn)

    if df.empty:
        return {"by_share_qty": [], "by_discount_pct": [], "by_officer": []}

    def share_bucket(val: float) -> str:
        qty = int(round(val))
        if qty == 1:
            return "1 Share"
        if qty == 2:
            return "2 Shares"
        if qty == 3:
            return "3 Shares"
        return "4+ Shares"

    share_order = ["1 Share", "2 Shares", "3 Shares", "4+ Shares"]
    df["share_bucket"] = df["share_qty"].apply(share_bucket)
    share_grouped = (
        df.groupby("share_bucket", as_index=False)
        .agg(
            client_count=("purchased", "count"),
            purchased_count=("purchased", "sum"),
        )
    )
    share_grouped["purchase_rate"] = (
        share_grouped["purchased_count"] / share_grouped["client_count"] * 100.0
    ).round(1)
    share_grouped["sort_key"] = share_grouped["share_bucket"].apply(
        lambda x: share_order.index(x) if x in share_order else 99
    )
    share_grouped = share_grouped.sort_values("sort_key")

    by_share_qty = [
        {
            "label": row["share_bucket"],
            "purchase_rate": float(row["purchase_rate"]),
            "client_count": int(row["client_count"]),
            "purchased_count": int(row["purchased_count"]),
        }
        for row in share_grouped.to_dict(orient="records")
    ]

    def discount_bucket(val: Any) -> str:
        if pd.isna(val):
            return "Unknown (Missing)"
        pct = float(val)
        if pct < 20:
            return "0% – 19%"
        if pct < 30:
            return "20% – 29%"
        if pct < 40:
            return "30% – 39%"
        return "40%+"

    discount_order = [
        "0% – 19%",
        "20% – 29%",
        "30% – 39%",
        "40%+",
        "Unknown (Missing)",
    ]
    df["discount_bucket"] = df["discount_pct"].apply(discount_bucket)
    disc_grouped = (
        df.groupby("discount_bucket", as_index=False)
        .agg(
            client_count=("purchased", "count"),
            purchased_count=("purchased", "sum"),
        )
    )
    disc_grouped["purchase_rate"] = (
        disc_grouped["purchased_count"] / disc_grouped["client_count"] * 100.0
    ).round(1)
    disc_grouped["sort_key"] = disc_grouped["discount_bucket"].apply(
        lambda x: discount_order.index(x) if x in discount_order else 99
    )
    disc_grouped = disc_grouped.sort_values("sort_key")

    by_discount_pct = [
        {
            "label": row["discount_bucket"],
            "purchase_rate": float(row["purchase_rate"]),
            "client_count": int(row["client_count"]),
            "purchased_count": int(row["purchased_count"]),
        }
        for row in disc_grouped.to_dict(orient="records")
    ]

    officer_grouped = (
        df.groupby("officer", as_index=False)
        .agg(
            client_count=("purchased", "count"),
            purchased_count=("purchased", "sum"),
        )
    )
    officer_grouped["purchase_rate"] = (
        officer_grouped["purchased_count"] / officer_grouped["client_count"] * 100.0
    ).round(1)
    officer_grouped = officer_grouped.sort_values(
        by=["client_count", "purchase_rate"], ascending=[False, False]
    )

    by_officer = [
        {
            "label": row["officer"],
            "purchase_rate": float(row["purchase_rate"]),
            "client_count": int(row["client_count"]),
            "purchased_count": int(row["purchased_count"]),
        }
        for row in officer_grouped.to_dict(orient="records")
    ]

    return {
        "by_share_qty": by_share_qty,
        "by_discount_pct": by_discount_pct,
        "by_officer": by_officer,
    }
