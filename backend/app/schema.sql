-- SQLite schema for Purchase Prediction Model & Sales Prioritization Dashboard

CREATE TABLE IF NOT EXISTS customers (
    client_id TEXT PRIMARY KEY,
    booking_date TEXT NOT NULL,
    officer TEXT NOT NULL,
    share_qty REAL NOT NULL,
    original_price REAL,
    discount_pct REAL,
    sales_price REAL NOT NULL,
    purchased INTEGER NOT NULL CHECK (purchased IN (0, 1))
);

CREATE TABLE IF NOT EXISTS predictions (
    client_id TEXT PRIMARY KEY,
    officer TEXT NOT NULL,
    sales_price REAL NOT NULL,
    probability REAL NOT NULL,
    band TEXT NOT NULL CHECK (band IN ('High', 'Medium', 'Low')),
    booking_date TEXT,
    share_qty REAL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (client_id) REFERENCES customers (client_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS model_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trained_at TEXT NOT NULL,
    total_clients INTEGER NOT NULL,
    purchased_clients INTEGER NOT NULL,
    token_clients INTEGER NOT NULL,
    purchase_rate REAL NOT NULL,
    roc_auc REAL NOT NULL,
    precision_score REAL NOT NULL,
    recall_score REAL NOT NULL,
    accuracy REAL NOT NULL,
    baseline_accuracy REAL NOT NULL,
    tn INTEGER NOT NULL,
    fp INTEGER NOT NULL,
    fn INTEGER NOT NULL,
    tp INTEGER NOT NULL,
    high_priority_count INTEGER NOT NULL
);
