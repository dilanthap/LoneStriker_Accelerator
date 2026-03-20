# Lone Striker Accelerator

A mobile application for amateur football strikers to receive personalised, adaptive training drill recommendations using machine learning. The system analyses a user's self-reported skill ratings to identify their primary weakness and generates a tailored weekly training plan — no expensive sensors or coaching infrastructure required.

---

## Overview

The Lone Striker Accelerator operates as a closed-loop training system:

1. The user self-reports skill ratings (1–10) across seven attributes
2. A K-Nearest Neighbours model identifies their primary tactical weakness
3. A recommendation engine assembles a difficulty-matched weekly drill plan
4. The user logs their drill results after each session
5. The system adaptively updates their skill profile based on performance
6. The updated profile informs the next plan generation cycle

---

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile Frontend | React Native (Expo) |
| Backend API | FastAPI (Python) |
| Machine Learning | scikit-learn — K-Nearest Neighbours |
| Training Data | FIFA player dataset (3,248 strikers) |
| Authentication | Supabase Auth |
| Cloud Database | Supabase (PostgreSQL) |
| Local Persistence | AsyncStorage |

---

## Architecture

```
┌─────────────────────────────────────────────┐
│             Presentation Layer              │
│   React Native App (Expo)                   │
│   SkillContext + AsyncStorage               │
└─────────────────────┬───────────────────────┘
                      │ HTTP / REST
┌─────────────────────▼───────────────────────┐
│          Business Logic Layer               │
│   FastAPI Backend                           │
│   ├── KNN Model (weakness prediction)       │
│   ├── Recommendation Engine                 │
│   └── Skill Progression Algorithm          │
└─────────────────────┬───────────────────────┘
                      │
┌─────────────────────▼───────────────────────┐
│               Data Layer                    │
│   Supabase (PostgreSQL)                     │
│   └── training_sessions table              │
└─────────────────────────────────────────────┘
```

---

## Project Structure

```
G21285877_LoneStrikerAccelerator/
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI app, endpoints, KNN model loading
│   │   ├── recommendation.py           # Plan generation logic
│   │   ├── training.py                 # Skill progression algorithm, Supabase persistence
│   │   ├── drills.py                   # Drill catalogue (36 drills across 6 skills × 3 tiers)
│   │   └── models.py                   # Pydantic schemas (PlayerInput, DrillResult, etc.)
│   ├── knn_Model/
│   │   ├── knn_training.ipynb          # Model training notebook
│   │   ├── model_comparison.ipynb      # KNN vs Decision Tree vs Random Forest comparison
│   │   ├── striker_knn_model.pkl       # Trained KNN model (k=13)
│   │   └── skill_scaler.pkl            # MinMaxScaler (0–100 → 1–10)
│   ├── dataset/
│   │   └── player-data-full.csv        # FIFA player dataset
│   ├── test_all.py                     # Full backend test suite (71 tests)
│   ├── requirements.txt
│   └── .env.example
├── src/
│   ├── screens/
│   │   ├── WelcomeScreen.js
│   │   ├── LoginScreen.js
│   │   ├── SignupScreen.js
│   │   ├── DashboardScreen.js          # Plan generation, session navigation
│   │   ├── LogTrainingScreen.js        # Drill logging with metric-aware inputs
│   │   ├── SettingsScreen.js           # Skill input, preferences, danger zone
│   │   └── HistoryScreen.js            # Progress tracking, trend charts
│   ├── context/
│   │   └── SkillContext.js             # Global skill state with dual persistence
│   ├── lib/
│   │   ├── api.js                      # API client (fetchTrainingPlan, logSession, etc.)
│   │   └── supabase.js                 # Supabase client initialisation
│   └── theme/
│       └── colors.js
├── .env.example
└── README.md
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/recommend` | Generate a personalised weekly training plan |
| `POST` | `/log-session` | Log drill results and update skill attributes |
| `GET` | `/history` | Retrieve a user's training session history |
| `DELETE` | `/history/{session_id}` | Delete a single training session |
| `DELETE` | `/user/{user_id}` | Delete all user data and auth account |

---

## ML Model

- **Algorithm:** K-Nearest Neighbours (`n_neighbors=13`, `metric="euclidean"`, `weights="distance"`)
- **Training data:** 3,248 FIFA striker records
- **Features:** 5 aggregated skill domains — shooting, passing, dribbling, pace, stamina
- **Target:** Weakest skill domain per player (derived via `argmin`)
- **Accuracy:** 88.15% on stratified 80/20 test split
- **Output:** Predicted weakness + per-class confidence scores via `predict_proba()`

---

## Skill Progression Algorithm

After each logged session the system applies a three-zone update rule:

| Performance Ratio | Outcome |
|---|---|
| ≥ 1.0 (met or exceeded benchmark) | Skill increases by `(ratio − 1.0) × 0.15`, capped at `+0.3` |
| 0.80 – 0.99 (grace zone) | No change |
| < 0.80 (significant underperformance) | Decrease applied only after **3 consecutive** underperforming sessions |

All values are clamped to `[1.0, 10.0]`.

---

## Setup

### Prerequisites

- Node.js ≥ 18
- Python 3.11+
- Expo CLI (`npm install -g expo-cli`)
- A Supabase project with a `training_sessions` table (schema below)

### 1. Clone the repository

```bash
git clone <repo-url>
cd G21285877_LoneStrikerAccelerator
```

### 2. Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env` (use `backend/.env.example` as a reference):

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
CORS_ORIGINS=*
```

Start the backend:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend setup

```bash
# From project root
npm install
```

Create `.env` in the project root (use `.env.example` as a reference):

```env
API_BASE_URL=http://localhost:8000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
```

> **Network configuration:**
> - Android emulator → `http://10.0.2.2:8000`
> - iOS simulator → `http://localhost:8000`
> - Physical device → `http://<your-local-ip>:8000`

Start the Expo dev server:

```bash
npx expo start
```

---

## Running Tests

All backend tests are in a single file and run with pytest:

```bash
cd backend
pytest test_all.py -v
```

**71 tests** covering:

- Difficulty tier mapping (7 tests)
- KNN model predictions including edge cases (8 tests)
- Skill progression algorithm — all three zones, clamp, speed/endurance metrics, streak guard (15 tests)
- `_clamp()` helper (5 tests)
- Recommendation engine — drill counts, difficulty matching, weekly plan structure (9 tests)
- Pydantic schema validation (8 tests)
- API endpoint integration — all 5 endpoints (15 tests)
- Progression insight message generation (4 tests)

Run a specific module only:

```bash
pytest test_all.py -v -k "knn"
pytest test_all.py -v -k "progression"
pytest test_all.py -v -k "api"
```

---

## Model Comparison

A notebook comparing KNN against Decision Tree and Random Forest on the same dataset and train/test split is available at `backend/knn_Model/model_comparison.ipynb`.

To run it:

```bash
cd backend/knn_Model
jupyter notebook model_comparison.ipynb
```

Results on the stratified 80/20 test split (3,248 FIFA striker records):

| Model | Accuracy | Weighted F1 |
|---|---|---|
| KNN (k=13, distance-weighted) | 88.15% | 0.8754 |
| Decision Tree | 90.46% | 0.9048 |
| Random Forest (100 trees) | 94.15% | 0.9408 |

KNN was selected over the higher-accuracy alternatives because its distance-weighted `predict_proba` output produces interpretable per-skill confidence scores, which are exposed directly to the user in the Dashboard. The notebook does not modify the production `striker_knn_model.pkl`.

---

## Supabase Table Schema

```sql
create table training_sessions (
    id             uuid primary key default gen_random_uuid(),
    user_id        text not null,
    user_skills    jsonb,
    drill_results  jsonb,
    focus_skill    text,
    timestamp      timestamptz default now()
);
```

---

## Key Features

- **Personalised weekly plans** — 1–5 configurable sessions per week
- **Adaptive skill progression** — performance-based updates with streak protection
- **Model confidence display** — per-class probability scores shown in the Dashboard
- **Plan staleness detection** — cached plans auto-invalidate when skills change
- **Dual persistence** — AsyncStorage for instant local reads, Supabase for durable cloud storage
- **Graceful degradation** — backend falls back to in-memory storage when Supabase is unavailable
- **Weak foot tracking** — optional weak foot inputs on shooting/passing drills
- **Session deletion** — individual sessions removable from history
- **Account deletion** — full data wipe with double confirmation (Danger Zone)
- **Cross-platform** — iOS and Android via React Native / Expo
