# Software Requirements Specification (SRS)
## Project: Purchase Prediction Model & Sales Prioritization Dashboard

**Version:** 1.0  
**Date:** December 25, 2026  

---

## 1. Introduction

### 1.1 Purpose
This document specifies the functional, non-functional, data, and architectural requirements for the **Purchase Prediction Model** system. The application predicts the likelihood that "token" clients (prospects who have paid a small initial booking deposit) will convert into confirmed buyers (clients who start EMI or pay in full) and presents prioritized insights on a single-page web dashboard so a sales manager can decide whom to call first.

### 1.2 Scope
The system consists of:
- A **PostgreSQL** database storing client data, model evaluation runs, and prediction scores.
- A **FastAPI (Python)** backend implementing a Scikit-learn machine learning pipeline and exposing four REST API endpoints.
- A **Next.js** single-page frontend consuming data exclusively from the backend API.

**Out of Scope:** User authentication/login, adding or editing client records (CRUD), file upload UI, and online cloud hosting.

### 1.3 Definitions & Acronyms
- **Token Client:** A client who has paid an initial booking deposit (`purchased = 0`).
- **Confirmed Buyer:** A client who has started EMI or paid in full (`purchased = 1`).
- **OOF (Out-of-Fold) Prediction:** Predictions made on validation folds during cross-validation to prevent data leakage.
- **ROC AUC:** Area Under the Receiver Operating Characteristic Curve.
- **BDT:** Bangladeshi Taka.

---

## 2. Overall Description

### 2.1 Technology Stack
| Component | Technology |
| :--- | :--- |
| **Frontend** | Next.js (with any charting library) |
| **Backend** | FastAPI (Python) |
| **Database** | PostgreSQL |
| **Machine Learning** | Pandas, NumPy, Scikit-learn, joblib |

### 2.2 Dataset Overview (`purchase_training_data.csv`)
- **Records:** 158 clients (one row per client)
- **Booking Period:** 1 July 2026 – 14 August 2026
- **Target Distribution:** 68 confirmed buyers (`purchased = 1`, 43.0%), 90 token clients (`purchased = 0`, 57.0%)

| Column | Type | Description | Constraints / Notes |
| :--- | :--- | :--- | :--- |
| `client_id` | Integer/String | Client reference number | Reference only; **not** a model input |
| `booking_date` | Date | Date the client booked | Recent bookings have less time to confirm |
| `officer` | String | Assigned sales officer | Categorical feature |
| `share_qty` | Integer | Number of shares booked | Numeric feature |
| `original_price` | Numeric | Price before discount (BDT) | Missing/null for 43 clients |
| `discount_pct` | Numeric | Discount percentage given | Missing/null for the same 43 clients (**unknown, not zero**) |
| `sales_price` | Numeric | Price after discount (BDT) | Numeric feature |
| `purchased` | Integer (0/1) | Target variable | `1` = EMI/full payment, `0` = still token |

---

## 3. Functional Requirements

### 3.1 Database Management (PostgreSQL)
- **FR-DB-1:** Load `purchase_training_data.csv` into a `customers` table.
- **FR-DB-2:** Maintain a `predictions` table to store the out-of-fold probability scores (0–100%) and priority bands for the 90 token clients.
- **FR-DB-3:** Maintain a `model_runs` table to record evaluation metrics (ROC AUC, precision, recall, confusion matrix, baseline comparison, and timestamp) for each training run.
- **FR-DB-4:** Provide a reproducible SQL script or migration file that creates all three tables.

### 3.2 Machine Learning Pipeline
- **FR-ML-1 (Pipeline Construction):** Build a single Scikit-learn pipeline that handles missing values (treating empty `original_price` and `discount_pct` as unknown, not zero), encodes categorical features (e.g., `officer`), and fits a `RandomForestClassifier`.
- **FR-ML-2 (No Data Leakage):** Exclude `client_id` from model features. Never evaluate on training rows.
- **FR-ML-3 (Evaluation):** Use **5-fold stratified cross-validation** to compute:
  - ROC AUC
  - Precision
  - Recall
  - Confusion Matrix
  - Comparison against the majority-class baseline (always predicting "not purchased" = **57.0% accuracy**)
- **FR-ML-4 (Out-of-Fold Scoring):** Generate probability scores (0% to 100%) for each of the 90 token clients using out-of-fold predictions and persist them to the `predictions` table.
- **FR-ML-5 (Model Persistence):** Save the trained pipeline artifact using `joblib`.
- **FR-ML-6 (Priority Bands):** Categorize each token client based on predicted probability:
  - **High:** $\ge 60\%$
  - **Medium:** $40\% - 59\%$
  - **Low:** $< 40\%$

### 3.3 Backend API Endpoints (FastAPI)
| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/train` | `POST` | Triggers model training, 5-fold stratified CV evaluation, OOF prediction generation, `joblib` model saving, and database updates (`model_runs` & `predictions`). |
| `/metrics` | `GET` | Returns the latest model evaluation metrics, confusion matrix, and baseline comparison from `model_runs`. |
| `/predictions` | `GET` | Returns the list of token clients ordered by highest probability first, including `client_id`, `officer`, `sales_price`, probability, and band. |
| `/analytics` | `GET` | Returns aggregated purchase rate and client count grouped by `share_qty`, `discount_pct`, and `officer`. |

### 3.4 Frontend Dashboard (Next.js)
The website shall be a single page that fetches all data from the FastAPI endpoints and displays:
- **FR-UI-1:** A **Train model** button that invokes `POST /train` and refreshes displayed results upon completion.
- **FR-UI-2:** Four KPI summary figures:
  1. Total clients
  2. Overall purchase rate
  3. ROC AUC score
  4. Count of **High** priority token clients
- **FR-UI-3:** A ranked table of token clients displaying `client_id`, `officer`, `sales_price`, predicted probability (%), and priority band.
- **FR-UI-4:** Two analytical charts *(optional if time-constrained)*:
  1. Purchase rate by share quantity (`share_qty`)
  2. Purchase rate by discount (`discount_pct`)
- **FR-UI-5:** A short disclaimer note explaining:
  - How far the model scores can be trusted given the small dataset and weak signal.
  - How recency bias affects results (clients booked recently have had less time to confirm).

---

## 4. Non-Functional Requirements

- **NFR-1 (Privacy & Security):** The dataset must remain private. Do **not** commit the CSV file, database passwords, or secrets to any public repository, and do **not** upload the data to external websites.
- **NFR-2 (Model Sanity Check):** Due to the small dataset and weak signal, an expected ROC AUC is approximately `0.59` (where `0.50` is random guessing). A score above `0.85` must be investigated for data leakage or implementation bugs.
- **NFR-3 (Maintainability):** Source code must be cleanly organized into two top-level folders: `frontend` and `backend`.
- **NFR-4 (Reproducibility):** Include a `README` file with clear, step-by-step instructions to set up the database, backend, and frontend locally.

---

## 5. Deliverables Checklist
- [ ] Source code separated into `frontend/` and `backend/` folders (excluding the CSV and any passwords/secrets).
- [ ] SQL or migration file creating `customers`, `predictions`, and `model_runs`.
- [ ] Trained Scikit-learn model saved via `joblib`.
- [ ] `README.md` with local setup and run instructions.
- [ ] Local live demo showing the **Train model** action and updated dashboard results.