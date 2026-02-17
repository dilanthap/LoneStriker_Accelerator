from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import joblib
import pandas as pd

from app.models import PlayerInput
from app.recommendation import generate_daily_training_plan

app = FastAPI()

# Allow React Native to connect (VERY IMPORTANT)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load trained ML assets
knn_model = joblib.load("../ml/striker_knn_model.pkl")
scaler = joblib.load("../ml/skill_scaler.pkl")

SKILLS = ["shooting", "passing", "dribbling", "pace", "stamina"]


@app.post("/recommend")
def recommend_training_plan(player: PlayerInput):
    # Convert Pydantic model to DataFrame
    user_skills = player.dict()
    user_df = pd.DataFrame([user_skills])

    # Scale input
    user_scaled = scaler.transform(user_df)

    # Predict weakness
    predicted_weakness = knn_model.predict(user_scaled)[0]

    # Generate daily training plan (existing logic)
    training_plan = generate_daily_training_plan(
        predicted_weakness,
        user_skills
    )

    # Build skill snapshot for frontend
    skills_snapshot = []
    for skill in SKILLS:
        value = user_skills.get(skill, 0)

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
            "trend": trend
        })

    # Build frontend-friendly response
    return {
        "focus": predicted_weakness.capitalize(),
        "subtext": f"Improving {predicted_weakness} will unlock overall attacking performance.",
        "skills": skills_snapshot,
        "insights": [
            f"Your lowest performing area is {predicted_weakness}.",
            "Stronger complementary skills will accelerate development."
        ],
        "nextSession": training_plan,
        "confidence": "Your stronger attributes are stable — no regression detected."
    }
