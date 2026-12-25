from __future__ import annotations

from typing import Literal
from pydantic import BaseModel


class ConfusionMatrixSchema(BaseModel):
    tn: int
    fp: int
    fn: int
    tp: int


class MetricsResponse(BaseModel):
    total_clients: int
    purchased_clients: int
    token_clients: int
    purchase_rate: float
    roc_auc: float
    precision: float
    recall: float
    accuracy: float
    baseline_accuracy: float
    confusion_matrix: ConfusionMatrixSchema
    high_priority_count: int
    trained_at: str


class TrainResponse(BaseModel):
    status: str
    message: str
    metrics: MetricsResponse
    trained_at: str


class PredictionItem(BaseModel):
    client_id: str
    officer: str
    sales_price: float
    probability: float
    band: Literal["High", "Medium", "Low"]
    booking_date: str | None = None
    share_qty: float | None = None


class PredictionsResponse(BaseModel):
    predictions: list[PredictionItem]
    total_token_clients: int
    high_count: int
    medium_count: int
    low_count: int


class AnalyticsBucket(BaseModel):
    label: str
    purchase_rate: float
    client_count: int
    purchased_count: int


class AnalyticsResponse(BaseModel):
    by_share_qty: list[AnalyticsBucket]
    by_discount_pct: list[AnalyticsBucket]
    by_officer: list[AnalyticsBucket]
