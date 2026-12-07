# TANDEM — Temporal Analysis of Network Data for Early Malicious Activity Prediction

> **Current Phase:** Phase 1 — **Module 01 (User Authentication)** & **Module 02 (Network Dataset Management)**

TANDEM is an AI/ML-based defensive cybersecurity platform designed to analyze network traffic captures, detect suspicious network activity, classify attacks, and forecast future attack trends. Phase 1 establishes the secure foundation: authenticated analyst workspaces and schema-agnostic network CSV dataset ingestion, validation, and preliminary inspection.

---

## 1. Technologies Used

### Frontend
- **React 18** + **TypeScript**
- **Vite** (dev server with `/api` proxy for same-origin HttpOnly cookie sessions)
- **Tailwind CSS** (dark cybersecurity console theme)
- **React Router DOM** (protected & public-only routes)
- **Axios** (`withCredentials: true` for HttpOnly JWT cookies)
- **Lucide React** icons
- **Recharts** (installed for upcoming analytics modules)

### Backend & Database
- **Python 3.13** + **FastAPI**
- **Pydantic v2** & **pydantic-settings**
- **SQLAlchemy 2.x** ORM + **SQLite**
- **PyJWT** (HS256 signed JWT access tokens)
- **bcrypt** (salted password hashing)
- **Swagger UI / OpenAPI** (`/api/docs`)

---

## 2. Folder Structure

```text
tandem/
├── .env.example
├── .gitignore
├── README.md
├── docs/
│   ├── API.md
│   └── DATABASE.md
├── backend/
│   ├── .env.example
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── database.py
│   │   │   └── security.py
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   ├── dataset.py
│   │   │   ├── activity_log.py
│   │   │   └── revoked_token.py
│   │   ├── schemas/
│   │   │   ├── auth.py
│   │   │   ├── dataset.py
│   │   │   └── dashboard.py
│   │   ├── services/
│   │   │   ├── activity_service.py
│   │   │   ├── auth_service.py
│   │   │   ├── csv_inspector.py
│   │   │   └── dataset_service.py
│   │   └── api/
│   │       ├── deps.py
│   │       └── routes/
│   │           ├── auth.py
│   │           ├── datasets.py
│   │           └── dashboard.py
│   ├── data/                # SQLite database directory (gitignored)
│   ├── storage/uploads/     # Server-generated UUID CSV storage (gitignored)
│   └── tests/
│       ├── conftest.py
│       ├── test_auth.py
│       ├── test_datasets.py
│       └── test_dashboard.py
└── frontend/
    ├── .env.example
    ├── eslint.config.js
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── index.css
        ├── context/AuthContext.tsx
        ├── services/
        ├── types/
        ├── utils/
        ├── components/
        ├── pages/
        └── tests/
```

---

## 3. Installation & Setup (Windows PowerShell)

### Prerequisites
- Python 3.11+ (tested on Python 3.13)
- Node.js 20+ & npm

### Step 1: Clone / Navigate to Project
```powershell
cd C:\Users\angua\OneDrive\Documents\Desktop\tandem
```

### Step 2: Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Generate a strong `SECRET_KEY` and update `backend\.env`:
```powershell
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
```
Paste the generated hex string into `SECRET_KEY=` in `backend\.env`. Never commit `.env` or real secrets to version control.

### Step 3: Frontend Setup
```powershell
cd ..\frontend
npm install
Copy-Item .env.example .env
```

---

## 4. Database Initialization

SQLite tables (`users`, `datasets`, `activity_logs`, `revoked_tokens`) are initialized automatically on FastAPI startup via `init_db()` (`Base.metadata.create_all(bind=engine)`), which preserves existing tables and data without dropping or resetting them. SQLite foreign key enforcement (`PRAGMA foreign_keys=ON`) is enabled on every connection.

See [docs/DATABASE.md](docs/DATABASE.md) for the complete schema specification.

---

## 5. Starting the Application (Windows PowerShell)

Open two PowerShell terminals:

### Terminal 1 — Start Backend (Port 8000)
```powershell
cd C:\Users\angua\OneDrive\Documents\Desktop\tandem\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- API Health Check: `http://127.0.0.1:8000/api/health`
- Swagger UI Docs: `http://127.0.0.1:8000/api/docs`

### Terminal 2 — Start Frontend (Port 5173)
```powershell
cd C:\Users\angua\OneDrive\Documents\Desktop\tandem\frontend
npm run dev
```
- Frontend Console: `http://localhost:5173`

> The Vite dev server proxies `/api/*` requests directly to `http://127.0.0.1:8000`, keeping HttpOnly session cookies same-origin during local development.

---

## 6. API Endpoints Summary

| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Register a new analyst account | Public |
| `POST` | `/api/auth/login` | Authenticate & set HttpOnly JWT cookie | Public |
| `POST` | `/api/auth/logout` | Revoke token & clear session cookie | Public / Cookie |
| `GET` | `/api/auth/me` | Retrieve current user profile | Required |
| `POST` | `/api/datasets/upload` | Upload & preliminarily inspect CSV | Required |
| `GET` | `/api/datasets` | List owned datasets (search/filter/page) | Required |
| `GET` | `/api/datasets/{dataset_id}` | View dataset inspection metadata | Owner Only |
| `GET` | `/api/datasets/{dataset_id}/preview` | Preview paginated CSV rows | Owner Only |
| `GET` | `/api/datasets/{dataset_id}/download` | Download original unmodified CSV | Owner Only |
| `DELETE` | `/api/datasets/{dataset_id}` | Delete dataset metadata & file | Owner Only |
| `GET` | `/api/dashboard/summary` | Real DB-backed user dataset metrics | Required |
| `GET` | `/api/dashboard/recent-activity` | Paginated user activity audit log | Required |

Full request/response documentation is in [docs/API.md](docs/API.md).

---

## 7. Running Tests & Quality Checks

### Backend Tests (`pytest`)
```powershell
cd C:\Users\angua\OneDrive\Documents\Desktop\tandem\backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Tests, Lint & Build
```powershell
cd C:\Users\angua\OneDrive\Documents\Desktop\tandem\frontend
npm test
npm run lint
npm run build
```

---

## 8. Roadmap (Future Phases)
- **Module 03:** Data Preprocessing
- **Module 04:** Network Feature Extraction
- **Module 05:** Machine Learning Model Training
- **Module 06:** Network Attack Detection
- **Module 07:** Attack Classification
- **Module 08:** Temporal Attack Forecasting
- **Module 09:** Threat Assessment and Alert Generation
- **Module 10:** Security Dashboard and Report Generation
