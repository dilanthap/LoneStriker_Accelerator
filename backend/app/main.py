import os
import sys

# make sure the `app` package is importable no matter where uvicorn is started
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

# Load environment variables from backend/.env
from dotenv import load_dotenv
load_dotenv(os.path.join(BASE_DIR, ".env"))

from fastapi import FastAPI, HTTPException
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

# Allow React Native to connect.
# CORS_ORIGINS env var can restrict origins in production;
# defaults to "*" for development convenience.
cors_origins = os.environ.get("CORS_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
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
    # ball_control is a technical supplementary skill and is intentionally
    # excluded from KNN — it is not a tactical domain the model was trained on.
    knn_skills = {
        "shooting": player.shooting,
        "passing": player.passing,
        "dribbling": player.dribbling,
        "pace": player.pace,
        "stamina": player.stamina,
    }

    # Build DataFrame from the 5 KNN skills only.
    user_df = pd.DataFrame([knn_skills])[SKILLS]

    # Predict weakness.
    predicted_weakness = knn_model.predict(user_df)[0]

    # Confidence scores per skill class.
    proba = knn_model.predict_proba(user_df)[0]
    class_labels = knn_model.classes_.tolist()
    confidence_scores = {
        label: round(float(prob), 2)
        for label, prob in zip(class_labels, proba)
    }

    # Session skills: the 5 KNN skills PLUS ball_control.
    # ball_control participates in drill selection and progression but not in KNN.
    session_skills = {**knn_skills, "ball_control": player.ball_control}

    # Generate weekly plan using the 6-skill profile.
    weekly_sessions = generate_weekly_plan(
        predicted_weakness,
        session_skills,
        frequency=player.preferred_training_frequency,
    )

    # Build skill snapshot for frontend (5 core skills only for the summary card).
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
        "weeklyPlan": weekly_sessions,
        "nextSession": weekly_sessions[0] if weekly_sessions else {},
        "confidence": _build_insight(knn_skills, predicted_weakness),
        "confidence_scores": confidence_scores,
    }


@app.post("/log-session", response_model=LogSessionResponse)
def log_session(session: LogSessionRequest):
    user_id = session.user_id or "anonymous"

    # Extract only the 6 tracked skill fields.
    # preferred_training_frequency and weak_foot_ability are preference fields,
    # not skills — they must not enter update_attributes or the stored session.
    SKILL_FIELDS = {"shooting", "passing", "dribbling", "pace", "stamina", "ball_control", "weak_foot_ability"}
    core_skills = {
        k: v for k, v in session.user_skills.model_dump().items()
        if k in SKILL_FIELDS
    }

    # Compute attribute changes BEFORE recording so the bad-streak query
    # does not count the current session against itself.
    updated, changes, insights = update_attributes(
        core_skills,
        session.drill_results,
        user_id=user_id,
    )

    # Persist only the 6 skill fields in the session record.
    record_session(
        user_id,
        core_skills,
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
                .limit(50) \
                .execute()
            return result.data
        except Exception as e:
            print(f"[WARNING] Failed to fetch from Supabase: {e}")
            return TRAINING_LOGS.get(user_id, [])
    return TRAINING_LOGS.get(user_id, [])


@app.delete("/history/{session_id}")
def delete_session(session_id: str, user_id: str = "anonymous"):
    """Delete a single training session. Verifies user_id ownership before deleting."""
    if supabase_client:
        try:
            supabase_client.table("training_sessions") \
                .delete() \
                .eq("id", session_id) \
                .eq("user_id", user_id) \
                .execute()
            return {"status": "deleted"}
        except Exception as e:
            print(f"[WARNING] Failed to delete session: {e}")
            raise HTTPException(status_code=500, detail="Failed to delete session")
    # In-memory fallback: sessions have no stable ID so nothing to do
    return {"status": "deleted"}


@app.delete("/user/{user_id}")
def delete_user(user_id: str):
    """Delete all training data for a user and remove their auth account."""
    if supabase_client:
        try:
            # Delete all training sessions first
            supabase_client.table("training_sessions") \
                .delete() \
                .eq("user_id", user_id) \
                .execute()
            # Delete the auth user (requires service role key)
            supabase_client.auth.admin.delete_user(user_id)
            return {"status": "deleted"}
        except Exception as e:
            print(f"[WARNING] Failed to delete user {user_id}: {e}")
            raise HTTPException(status_code=500, detail=str(e))
    # In-memory fallback
    TRAINING_LOGS.pop(user_id, None)
    return {"status": "deleted"}
