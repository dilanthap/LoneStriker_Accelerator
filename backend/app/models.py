from pydantic import BaseModel, Field

class PlayerInput(BaseModel):
    shooting: int = Field(..., ge=1, le=10)
    passing: int = Field(..., ge=1, le=10)
    dribbling: int = Field(..., ge=1, le=10)
    pace: int = Field(..., ge=1, le=10)
    stamina: int = Field(..., ge=1, le=10)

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
    # human-readable drill name (e.g. "5‑shot challenge")
    drill_name: str | None = None
    # for accuracy drills: minimum accuracy ratio to maintain skill
    benchmark: float | None = None
    # for time drills: "speed" (lower is better) or "endurance" (higher is better)
    timed_metric: str | None = None


class LogSessionRequest(BaseModel):
    user_id: str | None = None
    user_skills: PlayerInput
    drill_results: list[DrillResult]
    focus_skill: str | None = None      # the KNN-predicted weakness for this session


class LogSessionResponse(BaseModel):
    updated_attributes: dict[str, float]
    attribute_changes: dict[str, float]
    insight: str