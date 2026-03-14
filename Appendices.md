# Appendices — Lone Striker Accelerator
## Design and Implementation Report Supporting Artefacts

---

# APPENDIX A — System Architecture & Data Flow

## A1 — High-Level System Architecture

```mermaid
graph TB
    subgraph PL["PRESENTATION LAYER — React Native (Expo)"]
        SC[SkillContext\nState Provider]
        DS[DashboardScreen]
        LT[LogTrainingScreen]
        ST[SettingsScreen]
        HS[HistoryScreen]
        AS[(AsyncStorage\nLocal Cache)]
        DS & LT & ST & HS --> SC
        SC <--> AS
    end

    subgraph BL["BUSINESS LOGIC LAYER — FastAPI Backend"]
        EP1["/recommend\nPOST"]
        EP2["/log-session\nPOST"]
        EP3["/history\nGET"]
        subgraph ML["ML Subsystem"]
            KNN[KNN Classifier\nk=13, weights=distance]
        end
        RE[Recommendation Engine\nrecommendation.py]
        SP[Skill Progression Engine\ntraining.py]
        EP1 --> KNN --> RE --> EP1
        EP2 --> SP
    end

    subgraph DL["DATA LAYER"]
        SB[(Supabase\nPostgreSQL)]
        AUTH[Authentication\nRow-Level Security]
        TS[training_sessions\ntable]
        SB --> AUTH
        SB --> TS
    end

    SC -- "POST /recommend\nGET /history" --> EP1 & EP3
    LT -- "POST /log-session" --> EP2
    SP <--> SB
    EP3 --> SB
    BL -- "Response JSON" --> PL

    style PL fill:#1a1a2e,stroke:#4a90d9,color:#ffffff
    style BL fill:#16213e,stroke:#4a90d9,color:#ffffff
    style DL fill:#0f3460,stroke:#4a90d9,color:#ffffff
    style ML fill:#1a3a5c,stroke:#6ab0f5,color:#ffffff
```

> **Figure A1:** High-level system architecture of the Lone Striker Accelerator showing frontend, backend, and data layers.

---

## A2 — Data Flow Diagram (Closed-Loop System)

```mermaid
flowchart LR
    subgraph FLOW1["FLOW 1 — Plan Generation"]
        direction TB
        F1A["SkillContext\n(7 skill attrs + frequency)"]
        F1B["POST /recommend\nPlayerInput payload"]
        F1C["KNN Inference\npredict() + predict_proba()"]
        F1D["Recommendation Engine\nskill_to_difficulty()\nDRILLS lookup"]
        F1E["Weekly Plan Response\n(drills + confidence + insights)"]
        F1F["AsyncStorage Cache\n_planSkills snapshot"]
        F1A --> F1B --> F1C --> F1D --> F1E --> F1F
    end

    subgraph FLOW2["FLOW 2 — Session Logging"]
        direction TB
        F2A["LogTrainingScreen\nDrill result inputs"]
        F2B["POST /log-session\nDrillResult[] payload"]
        F2C["update_attributes()\nRatio calculation\nThree-zone logic\nBad-streak check"]
        F2D["Supabase Insert\ntraining_sessions"]
        F2E["Updated Skills\nattribute_changes + insights"]
        F2F["SkillContext Update\n→ AsyncStorage write"]
        F2A --> F2B --> F2C --> F2D
        F2C --> F2E --> F2F
    end

    F2F -. "Next Plan Generation\n(closed loop)" .-> F1A

    style FLOW1 fill:#1e3a5f,stroke:#4a90d9,color:#fff
    style FLOW2 fill:#3a1e2f,stroke:#d94a8a,color:#fff
```

> **Figure A2:** Closed-loop data flow showing plan generation and session logging flows, with SkillContext as the persistent bridge between cycles.

---

# APPENDIX B — Machine Learning Evidence

## B1 — Feature Engineering Mapping

| Tactical Domain | FIFA Sub-Attributes Used (Averaged to Produce Domain Score) |
|:---|:---|
| Shooting | `finishing`, `shot_power`, `long_shots`, `volleys`, `penalties`, `positioning` |
| Passing | `short_passing`, `long_passing`, `vision` |
| Dribbling | `dribbling`, `ball_control`, `agility`, `balance` |
| Pace | `acceleration`, `sprint_speed` |
| Stamina | `stamina`, `strength` |

> **Table B1:** Feature engineering mapping from raw FIFA attributes to tactical domain scores. Domain scores are arithmetic means of constituent attributes, rescaled from 0–100 to 1–10 via MinMaxScaler(feature_range=(1,10)).

---

## B2 — Model Evaluation Outputs

### Classification Report

> **Table B2a:** KNN classifier performance on 650-sample stratified test set (20% hold-out, random_state=42).

```
              precision    recall  f1-score   support

   dribbling       0.88      0.67      0.76        78
        pace       0.86      0.88      0.87        50
     passing       0.87      0.99      0.93       365
    shooting       0.92      0.65      0.76        93
     stamina       0.90      0.88      0.89        64

    accuracy                           0.88       650
   macro avg       0.89      0.81      0.84       650
weighted avg       0.88      0.88      0.88       650
```

---

### Confusion Matrix (Structure)

> **Table B2b:** Confusion matrix layout for KNN classifier (rows = actual class, columns = predicted class). Diagonal cells represent correct predictions. Off-diagonal misclassifications were concentrated between adjacent skill domains (e.g., shooting/dribbling, pace/stamina) rather than semantically unrelated classes.

```
              Predicted
              drib   pace   pass   shoot  stam
Actual drib  [  TP ]  ...    ...    ...    ...
       pace   ...   [ TP ]   ...    ...    ...
       pass   ...    ...   [ TP ]   ...    ...
       shoot  ...    ...    ...   [ TP ]   ...
       stam   ...    ...    ...    ...   [ TP ]
```

*Note: Exact per-cell counts not reproduced here; the full confusion matrix heatmap is available in `backend/knn_Model/knn_training.ipynb`, cell id `104022f7adce61d3`.*

---

### Elbow Curve — k Selection

> **Figure B2c:** Accuracy across k=1 to k=15 (KNeighborsClassifier, metric='euclidean', weights='distance') on held-out test set. k=13 was selected as the optimal value, balancing bias and variance at peak accuracy.

```
Accuracy
  1.00 |
  0.95 |
  0.90 |                          *  *  *  * [k=13]
  0.88 |                    *  *
  0.85 |              *  *
  0.80 |         *
  0.75 |    *
  0.70 | *
       +-----------------------------------> k
         1  2  3  4  5  6  7  8  9 10 11 12 13 14 15

  [*] = test accuracy at each k value
  Selected: k = 13  (accuracy = 0.8815)
```

---

# APPENDIX C — Algorithm & Code Evidence

## C1 — Difficulty Mapping Function

> **Figure C1:** Exact implementation of skill score to difficulty tier mapping from `backend/app/recommendation.py`.

```python
def skill_to_difficulty(score):
    if score <= 3:
        return "easy"
    elif score <= 7:
        return "medium"
    else:
        return "hard"
```

---

## C2 — Skill Progression Algorithm (Core Logic)

> **Figure C2:** Core skill progression logic illustrating fairness and robustness. Extracted from `update_attributes()` in `backend/app/training.py`.

```python
FLAT_WEIGHT = 0.15
MAX_DELTA = 0.3

for skill, ratios in ratios_by_skill.items():
    avg_ratio = sum(ratios) / len(ratios)

    # --- Performance ratio computation (per drill type) ---
    # Accuracy drills:  ratio = (actual / target) / benchmark
    # Speed drills:     ratio = target / actual        (lower time = better)
    # Endurance drills: ratio = actual / target         (longer time = better)

    # --- Three-zone update rule ---
    if avg_ratio >= 1.0:
        # Zone 1 — Improvement: skill increases proportionally, capped
        delta = min((avg_ratio - 1.0) * FLAT_WEIGHT, MAX_DELTA)

    elif avg_ratio < 0.80:
        # Zone 3 — Significant underperformance: decrease only after streak
        streak = get_bad_streak_from_history(user_id, skill)
        delta = (avg_ratio - 1.0) * FLAT_WEIGHT if streak >= 3 else 0.0

    else:
        # Zone 2 — Grace zone (0.80–0.99): no change applied
        delta = 0.0

    # --- Apply and clamp to [1.0, 10.0] ---
    old_value = updated.get(skill, 1.0)
    new_value = max(1.0, min(10.0, old_value + delta))
    updated[skill] = new_value
    changes[skill] = round(new_value - old_value, 3)
```

---

# APPENDIX D — Drill Catalogue Evidence

## D1 — Drill Catalogue Table (Representative Excerpt)

> **Table D1:** Representative excerpt from the drill catalogue (`backend/app/drills.py`). Benchmark values for accuracy drills represent the expected success ratio. Time-based drills specify a target duration in seconds and a `timed_metric` flag.

| Skill | Difficulty | Drill Name | Metric Type | Benchmark / Target |
|:---|:---|:---|:---|:---|
| Shooting | Easy | Stationary finishing | Accuracy | 0.50 (50%) |
| Shooting | Easy | Short-range accuracy shots | Accuracy | 0.50 (50%) |
| Shooting | Medium | First-time shots from cutbacks | Accuracy | 0.70 (70%) |
| Shooting | Medium | Shot placement drill | Accuracy | 0.70 (70%) |
| Shooting | Hard | Weak-foot finishing | Accuracy | 0.85 (85%) |
| Shooting | Hard | Shots under defensive pressure | Accuracy | 0.85 (85%) |
| Passing | Easy | Wall passes | Accuracy | 0.50 (50%) |
| Passing | Medium | One-touch passing circuit | Accuracy | 0.70 (70%) |
| Passing | Hard | Long passing accuracy drill | Accuracy | 0.85 (85%) |
| Dribbling | Easy | Cone slalom dribble | Time (speed) | 45s target |
| Dribbling | Medium | Speed dribble with turns | Time (speed) | 35s target |
| Dribbling | Hard | 1v1 shadow dribbling | Time (speed) | 25s target |
| Pace | Easy | Short acceleration sprints | Time (speed) | 8s target |
| Pace | Medium | Sprint and deceleration drill | Time (speed) | 12s target |
| Pace | Hard | Repeated sprint ability | Time (speed) | 20s target |
| Stamina | Easy | Light tempo run | Time (endurance) | 1200s target |
| Stamina | Medium | Interval running | Time (endurance) | 1800s target |
| Stamina | Hard | HIIT stamina circuit | Time (endurance) | 1800s target |
| Ball Control | Easy | Basic juggling challenge | Accuracy | 0.50 (50%) |
| Ball Control | Medium | Sustained juggling drill | Accuracy | 0.70 (70%) |
| Ball Control | Hard | Advanced juggling sequence | Accuracy | 0.80 (80%) |

---

# APPENDIX E — UI & UX Evidence

## E1 — Screen Flow Diagram

> **Figure E1:** Navigation flow of the Lone Striker Accelerator mobile application. Arrows reflect actual `navigation.navigate()` calls implemented in the codebase.

```mermaid
flowchart TD
    WL([WelcomeScreen])
    LG([LoginScreen])
    SU([SignupScreen])
    DB([DashboardScreen])
    LT([LogTrainingScreen])
    HS([HistoryScreen])
    ST([SettingsScreen])

    WL --> LG
    WL --> SU
    LG -- "Auth success\n(Supabase session)" --> DB
    SU -- "Auth success\n(Supabase session)" --> DB

    DB -- "Start Training\n(plan + sessionIndex)" --> LT
    LT -- "navigation.goBack()\n+ DeviceEventEmitter\nlsa:sessionCompleted" --> DB

    DB <-- "Tab Navigator" --> HS
    DB <-- "Tab Navigator" --> ST

    ST -. "Skills updated\n→ plan invalidation" .-> DB

    style WL fill:#2d2d2d,stroke:#aaa,color:#fff
    style LG fill:#2d2d2d,stroke:#aaa,color:#fff
    style SU fill:#2d2d2d,stroke:#aaa,color:#fff
    style DB fill:#1a3a5f,stroke:#4a90d9,color:#fff
    style LT fill:#3a1e2f,stroke:#d94a8a,color:#fff
    style HS fill:#1e3a1e,stroke:#4ad94a,color:#fff
    style ST fill:#3a3a1e,stroke:#d9d94a,color:#fff
```

---

## E2 — Key Screen Evidence (Annotated)

> **Table E2:** Key screen annotations evidencing design claims made in the report.

| Screen | Design Claim Evidenced | Annotation |
|:---|:---|:---|
| **DashboardScreen** | ML output is transparent and explainable | Renders `plan.confidence_scores` as a per-skill probability bar chart sourced directly from `knn_model.predict_proba()`. The `_build_insight()` function generates contextual natural-language text comparing the user's strongest and weakest skills. A `useFocusEffect` hook detects plan staleness by comparing `_planSkills` snapshot against SkillContext, automatically invalidating outdated cached plans. |
| **LogTrainingScreen** | Input validation prevents logically impossible results | `validateCurrentDrill()` enforces domain-specific constraints: shots on target ≤ shots taken; passes completed ≤ passes attempted; juggles achieved ≤ target juggles. Drills are presented sequentially (one at a time) with context-sensitive input fields. Timer component (`Timer`) is rendered only for timed skills. `submittedRef` guard prevents duplicate API submission. |
| **HistoryScreen** | Adaptive feedback is visible and actionable | Renders per-skill progress deltas comparing first vs latest session in the selected time window. A bar chart displays the last five sessions' skill values for the user-selected domain. An Insight card generates contextual text (improved / stable / declined) from the computed delta. Session cards are expandable to reveal drill-level results with names and values. |
| **SettingsScreen** | Self-reporting interface prevents invalid input | `NumberCounter` components constrain skill inputs to [1, 10] through increment/decrement buttons. A colour-coded Skill Overview card (green ≥7, amber ≥5, red <5) provides immediate visual profile feedback. Changes propagate through SkillContext → AsyncStorage immediately, triggering plan invalidation on next Dashboard focus. |

---

# APPENDIX F — Error Handling & Robustness

## F1 — Error Handling Strategy Table

> **Table F1:** Error handling strategies as implemented across frontend and backend modules.

| Scenario | Location | Handling Strategy | Implementation Reference |
|:---|:---|:---|:---|
| **Backend server offline / unreachable** | `src/lib/api.js` | `fetchWithTimeout` applies a 15-second `AbortController` timeout. `AbortError` and `"Network request failed"` are distinguished from API errors and surfaced with a specific message directing the user to check backend status and `API_BASE` configuration. | `fetchWithTimeout()`, `DashboardScreen.handleGenerate()` |
| **Supabase client initialisation failure** | `backend/app/training.py` | `create_client()` is wrapped in a try-except block. On failure, `supabase_client` is set to `None`. All subsequent Supabase operations check client availability and fall back to the in-memory `TRAINING_LOGS` dictionary. | `supabase_client = None` fallback, `record_session()`, `get_bad_streak_from_history()` |
| **Supabase query failure at runtime** | `backend/app/training.py`, `main.py` | Individual database operations (session insert, history fetch, streak query) are each wrapped in try-except. Failures print a `[WARNING]` log and fall back to in-memory storage or return a safe default (streak=0). | `get_bad_streak_from_history()`, `record_session()`, `/history` endpoint |
| **Invalid skill rating (out of range or wrong type)** | `backend/app/models.py` | Pydantic `Field(..., ge=1, le=10)` annotations on `PlayerInput` reject payloads with non-integer types or values outside [1, 10] with an HTTP 422 Unprocessable Entity response before business logic is reached. | `PlayerInput`, `DrillResult` schema definitions |
| **Logically impossible drill results** | `src/screens/LogTrainingScreen.js` | `validateCurrentDrill()` enforces: `shotsOnTarget ≤ shotsTaken`; `passesCompleted ≤ passesAttempted`; `repAchieved ≤ repTarget`. Violations display an inline error message and block navigation to the next drill. | `validateCurrentDrill()` |
| **Duplicate session submission** | `src/screens/LogTrainingScreen.js` | A `submittedRef` React ref is set to `true` immediately on `handleFinish()` invocation. Subsequent calls return early. The ref is reset to `false` only if the API call fails, allowing retry without duplication. | `submittedRef.current` guard in `handleFinish()` |
| **AsyncStorage read/write failure** | `src/context/SkillContext.js`, `DashboardScreen` | All AsyncStorage calls are wrapped in try-catch. Failures log a `[SkillContext]` warning and continue with in-memory state. The application remains functional with skills held in React state. | `SkillProvider` useEffect hooks |
| **Missing user authentication (anonymous session)** | `backend/app/main.py`, `training.py` | `user_id` is optional in `LogSessionRequest`. If absent or null, the backend defaults to `"anonymous"`. Bad-streak detection returns 0 for anonymous users (Supabase query is skipped). | `user_id = session.user_id or "anonymous"` |
