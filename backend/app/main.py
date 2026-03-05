import os
import sys

# make sure the `app` package is importable no matter where uvicorn is started
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import joblib
import pandas as pd

# use absolute imports so that the module can be referenced either as
# `app.main` (when running from the backend directory) or
# `backend.app.main` (when running from the workspace root).
from app.models import PlayerInput, LogSessionRequest, LogSessionResponse
from app.recommendation import generate_daily_training_plan
from app.training import update_attributes, record_session, TRAINING_LOGS

app = FastAPI()

# Allow React Native to connect (VERY IMPORTANT)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load trained ML assets using absolute paths so they are located
# correctly regardless of current working directory.
# the trained files live in the "knn_Model" directory alongside this
# repository's root.
MODEL_DIR = os.path.join(BASE_DIR, "knn_Model")
knn_model = joblib.load(os.path.join(MODEL_DIR, "striker_knn_model.pkl"))
scaler = joblib.load(os.path.join(MODEL_DIR, "skill_scaler.pkl"))

SKILLS = ["shooting", "passing", "dribbling", "pace", "stamina"]


@app.post("/recommend")
def recommend_training_plan(player: PlayerInput):
    # Convert Pydantic model to dict (ratings are 0-10)
    user_skills = player.dict()

    # Convert 0-10 user ratings to 0-100 percentages to match training data
    user_skills_pct = {k: v * 10 for k, v in user_skills.items()}
    user_df = pd.DataFrame([user_skills_pct])[SKILLS]

    # Scale input
    user_scaled = scaler.transform(user_df)

    # Predict weakness
    predicted_weakness = knn_model.predict(user_scaled)[0]

    # Generate daily training plan
    training_plan = generate_daily_training_plan(predicted_weakness, user_skills)

    # Build skill snapshot for frontend (use percentage values)
    skills_snapshot = []
    for skill in SKILLS:
        value = user_skills_pct.get(skill, 0)

        if value >= 75:
            status = "Strong"
            trend = "↑"
        elif value >= 60:
            status = "Solid"
            trend = "→"
        else:
            status = "Limiting"
            trend = "↓"

        skills_snapshot.append({
            "name": skill.capitalize(),
            "status": status,
            "trend": trend,
        })

    # Build frontend-friendly response
    return {
        "focus": predicted_weakness.capitalize(),
        "subtext": f"Improving {predicted_weakness} will unlock overall attacking performance.",
        "skills": skills_snapshot,
        "insights": [
            f"Your lowest performing area is {predicted_weakness}.",
            "Stronger complementary skills will accelerate development.",
        ],
        "nextSession": training_plan,
        "confidence": "Your stronger attributes are stable — no regression detected.",
    }


@app.post("/log-session", response_model=LogSessionResponse)
def log_session(session: LogSessionRequest):
    # store user history / drill results
    user_id = session.user_id or "anonymous"
    record_session(user_id, session.user_skills.model_dump(), session.drill_results)

    updated, changes, insights = update_attributes(
        session.user_skills.model_dump(),
        session.drill_results,
        user_id=user_id,
    )

    insight_text = " ".join(insights) if insights else "no meaningful change."

    return {
        "updated_attributes": updated,
        "attribute_changes": changes,
        "insight": insight_text,
    }


@app.get("/history")
def get_history(user_id: str = "anonymous"):
    return TRAINING_LOGS.get(user_id, [])
