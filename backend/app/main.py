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
from app.recommendation import generate_daily_training_plan, generate_weekly_plan
from app.training import update_attributes, record_session, TRAINING_LOGS, supabase_client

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
# NOTE: The KNN model was trained on raw 1-10 scaled values (MinMaxScaler with feature_range=(1,10))
# so we pass user ratings directly without re-scaling. The model must be trained with weights="distance".

SKILLS = ["shooting", "passing", "dribbling", "pace", "stamina"]


def _build_insight(user_skills: dict, weakness: str) -> str:
    """Generate a human-readable insight based on actual skill values."""
    strongest = max(user_skills, key=user_skills.get)
    strongest_val = user_skills[strongest]
    weakness_val = user_skills.get(weakness, 1)
    if strongest_val >= 8:
        return (
            f"Your {strongest} is your strongest asset at {strongest_val}/10. "
            f"Focusing on {weakness} ({weakness_val}/10) will unlock your full potential."
        )
    elif weakness_val <= 3:
        return (
            f"Your {weakness} is significantly limiting your overall performance at "
            f"{weakness_val}/10. Prioritise it in every session."
        )
    else:
        return (
            f"You are developing well. Target {weakness} ({weakness_val}/10) "
            f"to reach the next level."
        )


@app.post("/recommend")
def recommend_training_plan(player: PlayerInput):
    # Extract only the 5 core KNN skills for model inference.
    # ball_control, weak_foot_ability, and preferred_training_frequency are
    # extended profile fields and are intentionally excluded from the ML model.
    knn_skills = {
        "shooting": player.shooting,
        "passing": player.passing,
        "dribbling": player.dribbling,
        "pace": player.pace,
        "stamina": player.stamina,
    }

    # Create DataFrame with the 5 KNN skill ratings only (1–10 scale).
    user_df = pd.DataFrame([knn_skills])[SKILLS]

    # Predict weakness using the KNN model.
    predicted_weakness = knn_model.predict(user_df)[0]

    # Confidence scores for each skill class.
    proba = knn_model.predict_proba(user_df)[0]
    class_labels = knn_model.classes_.tolist()
    confidence_scores = {
        label: round(float(prob), 2)
        for label, prob in zip(class_labels, proba)
    }

    # Generate a weekly plan: N sessions based on preferred_training_frequency.
    # Each session is a dict of { skill: [drill, ...] }.
    weekly_sessions = generate_weekly_plan(
        predicted_weakness,
        knn_skills,
        frequency=player.preferred_training_frequency,
        ball_control=player.ball_control,
        weak_foot_ability=player.weak_foot_ability,
    )

    # Build skill snapshot for frontend.
    skills_snapshot = []
    for skill in SKILLS:
        value = knn_skills.get(skill, 0)
        if value >= 7:
            status = "Strong"
            trend = "↑"
        elif value >= 5:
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

    return {
        "focus": predicted_weakness.capitalize(),
        "subtext": f"Improving {predicted_weakness} will unlock overall attacking performance.",
        "skills": skills_snapshot,
        "insights": [
            f"Your lowest performing area is {predicted_weakness}.",
            "Stronger complementary skills will accelerate development.",
        ],
        # weeklyPlan: array of N session dicts, one per training day this week.
        "weeklyPlan": weekly_sessions,
        # nextSession: first session kept for backward compatibility with LogTrainingScreen.
        "nextSession": weekly_sessions[0] if weekly_sessions else {},
        "confidence": _build_insight(knn_skills, predicted_weakness),
        "confidence_scores": confidence_scores,
    }


@app.post("/log-session", response_model=LogSessionResponse)
def log_session(session: LogSessionRequest):
    user_id = session.user_id or "anonymous"

    # Compute attribute changes BEFORE recording, so bad-streak query
    # does not count the current session against itself.
    updated, changes, insights = update_attributes(
        session.user_skills.model_dump(),
        session.drill_results,
        user_id=user_id,
    )

    # Persist after computing changes
    record_session(
        user_id,
        session.user_skills.model_dump(),
        session.drill_results,
        focus_skill=session.focus_skill,
    )

    insight_text = " ".join(insights) if insights else "No meaningful change."

    return {
        "updated_attributes": updated,
        "attribute_changes": changes,
        "insight": insight_text,
    }


@app.get("/history")
def get_history(user_id: str = "anonymous"):
    if supabase_client:
        try:
            result = supabase_client.table("training_sessions") \
                .select("*") \
                .eq("user_id", user_id) \
                .order("timestamp", desc=True) \
                .execute()
            return result.data
        except Exception as e:
            print(f"[WARNING] Failed to fetch from Supabase: {e}")
            # Fall back to in-memory
            return TRAINING_LOGS.get(user_id, [])
    return TRAINING_LOGS.get(user_id, [])
