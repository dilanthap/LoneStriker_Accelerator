from pydantic import BaseModel, Field
from typing import Optional

class PlayerInput(BaseModel):
    # Core KNN attributes (1–10). These five are the only fields passed to the ML model.
    shooting: int = Field(..., ge=1, le=10)
    passing: int = Field(..., ge=1, le=10)
    dribbling: int = Field(..., ge=1, le=10)
    pace: int = Field(..., ge=1, le=10)
    stamina: int = Field(..., ge=1, le=10)

    # Extended player profile fields — used for drill selection only, NOT passed to KNN.
    ball_control: int = Field(default=5, ge=1, le=10)
    weak_foot_ability: int = Field(default=8, ge=1, le=10)

    # Determines how many sessions are generated in the weekly plan (1–5).
    preferred_training_frequency: int = Field(default=3, ge=1, le=5)


class RecommendationResponse(BaseModel):
    predicted_weakness: str
    difficulty: str
    drills: list[str]


# --- logging/training models -------------------------------------------------

class DrillResult(BaseModel):
    skill: str
    metric: str
    actual: float
    target: float
    drill_name: Optional[str] = None
    benchmark: Optional[float] = None
    timed_metric: Optional[str] = None


class LogSessionRequest(BaseModel):
    user_id: Optional[str] = None
    user_skills: PlayerInput
    drill_results: list[DrillResult]
    focus_skill: Optional[str] = None


class LogSessionResponse(BaseModel):
    updated_attributes: dict[str, float]
    attribute_changes: dict[str, float]
    insight: str