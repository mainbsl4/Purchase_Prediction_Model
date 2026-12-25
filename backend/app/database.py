from __future__ import annotations

import sqlite3
from pathlib import Path
import pandas as pd

from app.config import CSV_PATH, DATABASE_PATH, SCHEMA_PATH


def get_connection() -> sqlite3.Connection:
    """Return a SQLite connection with row access by column name."""
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DATABASE_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    """Initialize SQLite tables from schema.sql."""
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    with get_connection() as conn:
        conn.executescript(schema_sql)
        conn.commit()


def load_csv_to_db(csv_path: Path = CSV_PATH) -> int:
    """Load purchase training CSV into the customers table, preserving NULLs."""
    if not csv_path.exists():
        raise FileNotFoundError(f"Training CSV not found at {csv_path}")

    df = pd.read_csv(csv_path)
    df["client_id"] = df["client_id"].astype(str).str.strip()
    df["booking_date"] = df["booking_date"].astype(str).str.strip()
    df["officer"] = df["officer"].fillna("Unassigned").astype(str).str.strip()

    rows = []
    for record in df.to_dict(orient="records"):
        orig_price = (
            None
            if pd.isna(record.get("original_price"))
            else float(record["original_price"])
        )
        disc_pct = (
            None
            if pd.isna(record.get("discount_pct"))
            else float(record["discount_pct"])
        )
        rows.append(
            (
                record["client_id"],
                record["booking_date"],
                record["officer"],
                float(record["share_qty"]),
                orig_price,
                disc_pct,
                float(record["sales_price"]),
                int(record["purchased"]),
            )
        )

    with get_connection() as conn:
        conn.executemany(
            """
            INSERT INTO customers (
                client_id, booking_date, officer, share_qty,
                original_price, discount_pct, sales_price, purchased
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(client_id) DO UPDATE SET
                booking_date = excluded.booking_date,
                officer = excluded.officer,
                share_qty = excluded.share_qty,
                original_price = excluded.original_price,
                discount_pct = excluded.discount_pct,
                sales_price = excluded.sales_price,
                purchased = excluded.purchased
            """,
            rows,
        )
        conn.commit()

    return len(rows)


def ensure_customers_loaded() -> int:
    """Ensure customers table is populated from CSV if empty."""
    with get_connection() as conn:
        count = conn.execute("SELECT COUNT(*) FROM customers").fetchone()[0]
    if count == 0:
        return load_csv_to_db()
    return int(count)
