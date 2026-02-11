from pydantic import BaseModel, Field

class PlayerInput(BaseModel):
    shooting: int = Field(..., ge=0, le=10)
    passing: int = Field(..., ge=0, le=10)
    dribbling: int = Field(..., ge=0, le=10)
    pace: int = Field(..., ge=0, le=10)
    stamina: int = Field(..., ge=0, le=10)

class RecommendationResponse(BaseModel):
    predicted_weakness: str
    difficulty: str
    drills: list[str]