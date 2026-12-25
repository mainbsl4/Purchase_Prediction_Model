# Purchase Prediction Model & Sales Prioritization Dashboard

A full-stack machine learning application that predicts the likelihood of **token clients** (`purchased = 0`) converting into **confirmed buyers** (`purchased = 1`), and presents a prioritized call list on a single-page Next.js dashboard.

---

## Architecture & Project Structure

- **Frontend (`frontend/`)**: Next.js (App Router), Tailwind CSS, shadcn/ui, Recharts
- **Backend (`backend/app/`)**: FastAPI, Pandas, NumPy, Scikit-learn, joblib
- **Database**: SQLite (`backend/data/purchase_prediction.db`) initialized from `backend/app/schema.sql`
- **Reverse Proxy & SSL (`nginx/`)**: Nginx + Certbot (for Docker deployment)

```text
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app, lifespan init, CORS
│   │   ├── config.py        # Environment & path configuration
│   │   ├── database.py      # SQLite connection & CSV loader
│   │   ├── ml.py            # 5-fold stratified CV pipeline & joblib persistence
│   │   ├── schemas.py       # Pydantic response models
│   │   ├── schema.sql       # SQLite table definitions
│   │   └── routers/
│   │       └── prediction.py
│   ├── Dockerfile
│   ├── requirements.txt
│   └── requirements.docker.txt
├── frontend/
│   ├── app/
│   ├── components/dashboard/
│   ├── lib/
│   └── Dockerfile
├── nginx/
│   ├── conf.d/default.conf
│   └── ssl.conf.example
├── docker-compose.yml
├── init-letsencrypt.sh
└── purchase_training_data_1.csv
```

---

## Option 1: Run Without Docker (Local Setup)

### Prerequisites
- **Python 3.11+**
- **Node.js 20+** and `npm`

### Step 1: Configure Environment Files

1. **Backend (`backend/.env`):**
   ```env
   DATABASE_PATH=data/purchase_prediction.db
   CSV_PATH=../purchase_training_data_1.csv
   MODEL_PATH=artifacts/purchase_model.joblib
   CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
   ```
2. **Frontend (`frontend/.env.local`):**
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```

### Step 2: Set Up & Start the FastAPI Backend
Open a terminal in the project root:

```powershell
cd backend

# Create virtual environment (if not already created)
python -m venv venv

# Install dependencies
.\venv\Scripts\pip.exe install -r requirements.txt

# Start the FastAPI server
.\venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
```

> **Note:** On macOS/Linux, use `source venv/bin/activate` and `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`.

On first startup, the backend automatically:
1. Executes `backend/app/schema.sql` to create `customers`, `predictions`, and `model_runs` in SQLite.
2. Loads `purchase_training_data_1.csv` into `customers` (preserving empty `original_price` and `discount_pct` as `NULL` / unknown).
3. Runs an initial 5-fold stratified CV training pass and saves the `joblib` pipeline to `backend/artifacts/purchase_model.joblib`.

### Step 3: Set Up & Start the Next.js Frontend
Open a second terminal in the project root:

```powershell
cd frontend
npm install
npm run dev
```

### Step 4: Open the Dashboard
- Frontend Dashboard: `http://localhost:3000`
- Backend API Docs (Swagger): `http://localhost:8000/docs`

Click **Train Model** on the dashboard to trigger `POST /train` and refresh all KPIs, ranked token client predictions, and conversion charts. Use **Print Report** to print or save the report as PDF.

---

## Option 2: Run With Docker (Nginx + Certbot)

### Prerequisites
- **Docker** and **Docker Compose** (`docker compose`)
- Ensure `purchase_training_data_1.csv` is present in the project root (mounted read-only into the backend container).

### Step 1: Build & Start All Services
From the project root:

```powershell
docker compose up --build -d
```

This starts four containers:
- `purchase_prediction_backend` (FastAPI + SQLite + Scikit-learn on internal port `8000`)
- `purchase_prediction_frontend` (Next.js production build on internal port `3000`, configured with `NEXT_PUBLIC_API_URL=/api`)
- `purchase_prediction_nginx` (Nginx reverse proxy on ports `80` and `443`)
- `purchase_prediction_certbot` (Certbot auto-renewal service)

### Step 2: Access the Application
- **Dashboard:** `http://localhost`
- **Backend API (via Nginx):** `http://localhost/api/metrics`

### Useful Docker Commands
```powershell
# View container status
docker compose ps

# Follow logs
docker compose logs -f

# Stop all containers
docker compose down

# Stop and remove volumes (resets SQLite DB & saved model)
docker compose down -v
```

### Step 3: Enable HTTPS with Certbot (Production Server)
On a public server with a domain name whose DNS `A` record points to your server IP:

```bash
chmod +x init-letsencrypt.sh
./init-letsencrypt.sh yourdomain.com admin@yourdomain.com
```

This obtains the Let's Encrypt certificate, updates `nginx/conf.d/default.conf` from `nginx/ssl.conf.example` with HTTPS (port `443`) + HTTP-to-HTTPS redirect, and reloads Nginx. The `certbot` container automatically checks for certificate renewal every 12 hours.

---

## API Endpoints

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/train` | `POST` | Runs 5-fold stratified CV, generates OOF predictions for the 90 token clients, saves `joblib` model, and updates SQLite (`model_runs` & `predictions`). |
| `/metrics` | `GET` | Returns latest ROC AUC, precision, recall, accuracy vs. `57.0%` baseline, and confusion matrix. |
| `/predictions` | `GET` | Returns ranked token clients ordered by highest probability first (`High >= 60%`, `Medium 40–59%`, `Low < 40%`). |
| `/analytics` | `GET` | Returns purchase rate and client count grouped by `share_qty`, `discount_pct`, and `officer`. |
