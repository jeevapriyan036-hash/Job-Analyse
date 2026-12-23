# JobShield: Intelligent Fake Job Recruitment Detection System Using Support Vector Machine (SVM)

JobShield helps students, freshers, and job seekers evaluate recruitment advertisements before applying, sharing sensitive documents, or paying fees. It combines a **TF-IDF + LinearSVC (balanced)** machine learning pipeline trained on the real **EMSCAD** dataset with **7 negation-aware rule-based fraud indicators** and a transparent, documented **0–100 heuristic risk score**.

---

## Architecture Diagram

```mermaid
flowchart LR
    U["Job Seeker / Admin Browser"] --> FE["React + Vite + Tailwind + Recharts"]
    FE -->|"REST JSON + Bearer JWT"| API["Flask REST API + Flask-CORS"]
    API --> AUTH["Auth Service (bcrypt + JWT + RevokedToken)"]
    API --> DB[("MySQL 8+ (SQLAlchemy ORM)")]
    API --> ML["Shared Preprocessing + LinearSVC Pipeline"]
    API --> RULES["Negation-Aware Rule Engine (7 Indicators)"]
    ML --> SCORE["Hybrid Risk Score (0-100 Index) & Disagreement Check"]
    RULES --> SCORE
    SCORE --> DB
    SCORE --> API
```

---

## Project Structure

```text
Job Analyser/
├── frontend/                  # React (Vite), JavaScript, Tailwind CSS, React Router, Recharts
│   ├── src/
│   │   ├── components/        # AppLayout (responsive sidebar), Badges, ProtectedRoute
│   │   ├── context/           # AuthContext (session validation & logout revocation)
│   │   ├── pages/             # Landing, Login, Register, Dashboard, Analyze, Result, History, Admin, About
│   │   ├── services/api.js    # Centralized API client
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── tailwind.config.js
│   └── vite.config.js
├── backend/
│   ├── app/                   # Flask factory, config, SQLAlchemy engine & ORM models
│   ├── routes/                # auth_routes, prediction_routes, history_routes, admin_routes
│   ├── services/              # auth_service, risk_engine, explanation_service
│   ├── ml/                    # preprocessing.py (shared), train_model.py, predictor.py
│   ├── dataset/               # fake_job_postings.csv (EMSCAD dataset)
│   ├── saved_models/          # jobshield_svm_pipeline.joblib, metrics.json
│   ├── scripts/create_admin.py# CLI admin provisioning (never public registration)
│   ├── tests/verify_api.py    # Automated API, DB, ownership & logout revocation tests
│   ├── .env.example
│   ├── requirements.txt
│   └── run.py
├── database/
│   └── schema.sql             # MySQL 8+ DDL (users, job_predictions, revoked_tokens)
├── requirements.txt
└── README.md
```

---

## Tech Stack

- **Frontend:** React 18 (Vite), JavaScript, Tailwind CSS, React Router v6, Recharts, Lucide React
- **Backend:** Python, Flask, Flask-CORS, PyJWT, bcrypt, python-dotenv
- **Machine Learning:** scikit-learn (`TfidfVectorizer`, `ColumnTransformer`, `OneHotEncoder`, `LinearSVC`), pandas, NumPy, joblib
- **Database:** MySQL 8.0+ with SQLAlchemy ORM (`PyMySQL` driver)

---

## Setup Instructions

### 1. Database Setup (MySQL)

1. Install and start **MySQL 8.0+** (port `3306`).
2. Run the schema script to create the database and tables:
   ```sql
   SOURCE database/schema.sql;
   ```
   Core tables:
   - `users` (`id`, `full_name`, `email`, `password_hash`, `role`, `created_at`, `updated_at`)
   - `job_predictions` (`id`, `user_id` FK → `users.id`, job fields, `classification`, `decision_score`, `risk_score`, `risk_category`, `indicators_json`, `explanation`, `created_at`)
   - Supporting security table: `revoked_tokens` (`id`, `jti`, `user_id` FK → `users.id`, `expires_at`, `revoked_at`) so logged-out JWTs stop working immediately.

### 2. Backend Setup

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# Install dependencies
pip install -r requirements.txt
```

Copy `backend/.env.example` to `backend/.env` and set strong random values for `SECRET_KEY` and `JWT_SECRET_KEY`, plus your MySQL credentials in `DATABASE_URL`:

```env
DATABASE_URL=mysql+pymysql://root:your-mysql-password@127.0.0.1:3306/jobshield
```

*(Note: For quick local preview without MySQL, `DATABASE_URL=sqlite:///jobshield_dev.db` is also supported by SQLAlchemy using the identical ORM models, foreign keys, and constraints.)*

### 3. Dataset & Model Training

The real **EMSCAD (Employment Scam Aegean Dataset)** (`fake_job_postings.csv`, attributed to the Laboratory of Information & Communication Systems Security, University of the Aegean) is placed in `backend/dataset/fake_job_postings.csv`.

If you ever need to re-download it:
- Kaggle mirror: `https://www.kaggle.com/datasets/shivamb/real-or-fake-fake-jobposting-prediction`
- Hugging Face mirror: `https://huggingface.co/datasets/victor/real-or-fake-fake-jobposting-prediction/resolve/main/fake_job_postings.csv`
- OpenML ID: `46655`

Train and evaluate the model:

```bash
cd backend
python -m ml.train_model
```

This generates:
- `backend/saved_models/jobshield_svm_pipeline.joblib`
- `backend/saved_models/metrics.json`

### 4. Create an Administrator Account (CLI Only)

Administrators can **never** be created via public registration (`POST /api/auth/register` always sets `role='user'`).

```bash
cd backend
python scripts/create_admin.py --name "JobShield Admin" --email admin@jobshield.local
```

### 5. Run the Backend & Frontend

Terminal 1 (Backend API on port `5000`):
```bash
cd backend
python run.py
```

Terminal 2 (Frontend Vite server on port `5173`):
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## REST API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server, DB connectivity, and model readiness check |
| `GET` | `/api/model/info` | Public | Real EMSCAD evaluation metrics and confusion matrix |
| `POST` | `/api/auth/register` | Public | Register a standard user (`role` is forced to `'user'`) |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive expiring JWT |
| `POST` | `/api/auth/logout` | Bearer | Revoke current JWT immediately in `revoked_tokens` |
| `GET` | `/api/auth/me` | Bearer | Return authenticated user profile |
| `POST` | `/api/predict` | Bearer | Validate posting, run SVM + rules, persist & return report |
| `GET` | `/api/history` | Bearer | List only the authenticated user's records (supports `q`, `classification`, `risk_category`) |
| `GET` | `/api/history/:id` | Bearer | Retrieve one record (returns `403` if owned by another user) |
| `DELETE` | `/api/history/:id` | Bearer | Delete one record (returns `403` if owned by another user) |
| `GET` | `/api/admin/stats` | Admin | System totals, distributions, top indicators, daily trend & recent activity |

---

## Documented Risk Score Formula (Not a Probability)

JobShield computes a transparent **0–100 heuristic risk index**—explicitly **not a probability**—and intentionally displays **no confidence percentage** because standard `LinearSVC` outputs uncalibrated margin scores.

```text
model_component = round(clip((svm_decision_score + 1.2) / 2.4, 0, 1) * 50)
rule_component  = min(50, sum(weights of triggered indicators))
risk_score      = min(100, model_component + rule_component)
```

| Risk Category | Score Range |
| --- | --- |
| **Low** | `0 – 34` (below 35) |
| **Medium** | `35 – 64` |
| **High** | `65 – 100` |

### Rule-Based Indicator Weights (Negation-Aware)

| Indicator | Severity | Max Weight |
| --- | --- | --- |
| OTP, Bank, or Identity Detail Requests | High | +25 |
| Upfront Payment Requests | High | +22 |
| Unrealistic Earnings Claims | Medium | +14 |
| Personal Email or Messaging-App Contact | Medium | +12 |
| Pressure or Unusual Application Instructions | Medium | +12 |
| Missing Company Information | Low | +8 |
| Vague Job Description | Low | +8 |

Anti-scam phrases such as *"we never charge a fee"*, *"no registration fee"*, *"zero fee"*, and *"do not ask for OTP or bank details"* are excluded by a negation window so legitimate companies are not falsely flagged.

When the **SVM model** and **rule-based indicators** conflict (e.g., model predicts `Genuine Job` while rules flag fee/OTP requests, or model predicts `Suspicious Job` while no explicit scam phrases trigger), JobShield raises a visible **Disagreement Warning**.

---

## Sample Input and Output

### Sample Input (`POST /api/predict`)

```json
{
  "title": "Work From Home Data Entry Clerk - Immediate Joining",
  "company_name": "",
  "company_profile": "",
  "description": "Urgently hiring! Limited slots remaining. Earn $500 per day with no skills needed and no interview required. Instant selection guaranteed! Send a refundable security deposit of $50 registration fee and share your OTP and bank account details. Contact us only on WhatsApp or Telegram at urgent.hiring2026@gmail.com.",
  "qualifications": "No experience required.",
  "salary_range": "",
  "employment_type": "Part-time",
  "experience": "Not Applicable",
  "location": "Remote",
  "application_method": "WhatsApp / Gmail only"
}
```

### Sample Output (`201 Created`)

```json
{
  "classification": "Suspicious Job",
  "prediction_class": 1,
  "decision_score": 1.1289,
  "is_calibrated": false,
  "confidence_percentage": null,
  "risk_score": 99,
  "risk_category": "High",
  "is_probability": false,
  "score_breakdown": {
    "model_component": 49,
    "model_max": 50,
    "rule_component": 50,
    "rule_max": 50
  },
  "disagreement": {
    "has_disagreement": false,
    "message": ""
  }
}
```

*(Legitimate Software Engineer posting containing `"We never charge a fee and do not ask for OTP or bank account details"` returned `Genuine Job`, `decision_score: -1.3518`, `risk_score: 0`, `risk_category: "Low"`, and `0` triggered indicators.)*

---

## Model Evaluation (Real EMSCAD Dataset)

Preprocessing **before** splitting:
1. Handle missing values and strip HTML tags/entities (`ml/preprocessing.py` — identical module used at inference).
2. Compute `salary_available` and `profile_available` binary flags.
3. Deduplicate postings across normalized text and metadata fields (**1,963 duplicates removed** to prevent data leakage).
4. **Stratified 80/20 split** preserving the minority fraud rate (**4.54%**).

| Dataset Metric | Value |
| --- | --- |
| Raw rows | 17,880 (866 fraudulent) |
| Duplicates removed | 1,963 |
| Clean rows | 15,917 (15,194 genuine, 723 fraudulent) |
| Train / Test split | 12,733 / 3,184 (145 fraud in test set) |

### Test-Set Results (Fraud Class = `1`)

| Model | Accuracy | Precision | Recall | F1 Score |
| --- | --- | --- | --- | --- |
| **LinearSVC (`class_weight='balanced'`, `C=0.5`)** | **98.71%** | **91.94%** | **78.62%** | **84.76%** |
| LogisticRegression (balanced, reference) | 97.36% | 66.31% | 85.52% | 74.70% |
| DummyClassifier (`stratified`) | 90.89% | 3.23% | 3.45% | 3.33% |
| DummyClassifier (`most_frequent`) | 95.45% | 0.00% | 0.00% | 0.00% |

### LinearSVC Confusion Matrix (3,184 Test Postings)

| | Predicted: Genuine Job | Predicted: Suspicious Job |
| --- | :---: | :---: |
| **Actual: Genuine (3,039)** | **3,029** (TN) | **10** (FP) |
| **Actual: Fraudulent (145)** | **31** (FN) | **114** (TP) |

---

## Automated Verification

```bash
cd backend
python tests/verify_api.py
```

Covers health check, model metrics, registration role-escalation protection, duplicate email `409`, auth guards `401`/`403`, missing-field validation `400`, negation-safe genuine prediction, multi-indicator scam prediction, cross-user ownership isolation `403`, admin stats, deletion, immediate logout token revocation `401`, and expired JWT rejection `401`.

---

## Known Limitations

1. **Dataset Age:** EMSCAD postings primarily span 2012–2014; newer scam patterns (e.g., Telegram task scams, cryptocurrency deposits, AI-generated phishing ads) may rely more heavily on the rule-based layer than historical n-grams.
2. **Uncalibrated SVM Margins:** `LinearSVC` does not output calibrated probabilities, so JobShield reports raw decision scores and a documented heuristic index rather than confidence percentages.
3. **Rule Heuristics:** Cleverly obfuscated wording can evade regex rules, while unusually terse genuine ads may trigger mild warnings (such as missing company info or vague description).
4. **Advisory Role:** JobShield assists decision-making—it never replaces independently verifying the employer, official domain, and recruiter.

---

## Presentation / Viva Explanation Guide

1. **Problem:** Freshers and students are frequently targeted by recruitment scams asking for registration fees, OTPs, or banking details—and class imbalance (~4.5% scams) breaks naive classifiers.
2. **Why SVM (`LinearSVC`)?** Multi-field TF-IDF produces ~60,000 sparse features; LinearSVC finds the optimal maximum-margin separating hyperplane rapidly and accurately in high-dimensional sparse text spaces.
3. **Why Balanced Class Weights & F1?** A majority-class dummy model achieves **95.45% accuracy** while catching **0 scams** (`0% F1`). Using deduplication + stratified split + `class_weight='balanced'` yields **91.94% precision**, **78.62% recall**, and **84.76% F1** on the fraud class.
4. **Why Hybrid (ML + Negation-Aware Rules)?** ML captures subtle statistical language patterns, while explicit rules give human-readable explanations, prevent false alarms on *"we never charge a fee"*, and raise disagreement alerts when the two signals conflict.
5. **Why Security Matters:** Passwords use bcrypt, JWTs expire and are revoked server-side on logout, users are strictly isolated to their own history records, and admins can only be created via CLI script.
