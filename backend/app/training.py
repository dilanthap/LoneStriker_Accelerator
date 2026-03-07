from __future__ import annotations
from collections import defaultdict
from datetime import datetime
from typing import Dict, List, Optional, Tuple
import os

from app.models import DrillResult

# Supabase client initialization
try:
    from supabase import create_client
    SUPABASE_URL = os.environ.get("SUPABASE_URL")
    SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_KEY")
    supabase_client = create_client(SUPABASE_URL, SUPABASE_KEY) if SUPABASE_URL and SUPABASE_KEY else None
except Exception as e:
    print(f"[WARNING] Supabase client initialization failed: {e}")
    supabase_client = None

# in-memory stores used for demo and as fallback; would normally back to a real database
USER_HISTORY: Dict[str, Dict[str, Dict[str, int]]] = {}
TRAINING_LOGS: Dict[str, List[Dict]] = {}


def _clamp(value: float) -> float:
    return max(1.0, min(10.0, value))


def update_attributes(
    user_skills: Dict[str, float],
    drill_results: List[DrillResult],
    user_id: Optional[str] = None,
) -> Tuple[Dict[str, float], Dict[str, float], List[str]]:
    updated = {k: float(v) for k, v in user_skills.items()}
    changes: Dict[str, float] = {}
    insights: List[str] = []

    ratios_by_skill: Dict[str, List[float]] = defaultdict(list)

    for dr in drill_results:
        if dr.metric in ("accuracy", "count"):
            if dr.target == 0:
                continue
            ratio = dr.actual / dr.target
        elif dr.metric == "time":
            if dr.actual == 0:
                continue
            ratio = dr.target / dr.actual
        else:
            continue

        ratios_by_skill[dr.skill].append(ratio)

    for skill, ratios in ratios_by_skill.items():
        avg_ratio = sum(ratios) / len(ratios)
        weight = 0.2 / len(ratios)
        delta = (avg_ratio - 1.0) * weight

        decrease_allowed = False
        if avg_ratio < 0.8 and delta < 0:
            if user_id:
                user_hist = USER_HISTORY.setdefault(user_id, {})
                skill_hist = user_hist.setdefault(skill, {"bad_streak": 0})
                skill_hist["bad_streak"] += 1
                if skill_hist["bad_streak"] >= 3:
                    decrease_allowed = True
        else:
            if user_id:
                user_hist = USER_HISTORY.setdefault(user_id, {})
                skill_hist = user_hist.setdefault(skill, {"bad_streak": 0})
                skill_hist["bad_streak"] = 0

        if delta < 0 and not decrease_allowed:
            delta = 0.0

        old_value = updated.get(skill, 1.0)
        new_value = _clamp(old_value + delta)
        updated[skill] = new_value
        changes[skill] = new_value - old_value

        if changes[skill] > 0:
            insights.append(f"{skill} improved by {changes[skill]:.2f}.")
        elif changes[skill] < 0:
            streak = (
                USER_HISTORY.get(user_id, {}).get(skill, {}).get("bad_streak", 0)
                if user_id
                else 0
            )
            insights.append(
                f"{skill} decreased by {abs(changes[skill]):.2f} (bad-streak={streak})."
            )

    return updated, changes, insights


def record_session(
    user_id: str, user_skills: Dict[str, float], drill_results: List[DrillResult]
) -> None:
    entry = {
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "user_skills": user_skills.copy(),
        "drill_results": [dr.model_dump() for dr in drill_results],
    }
    
    # Try to persist to Supabase if available
    if supabase_client:
        try:
            supabase_client.table("training_sessions").insert({
                "user_id": user_id,
                "user_skills": user_skills,
                "drill_results": [dr.model_dump() for dr in drill_results],
            }).execute()
        except Exception as e:
            print(f"[WARNING] Failed to write to Supabase: {e}")
            # Fall back to in-memory
            TRAINING_LOGS.setdefault(user_id, []).append(entry)
    else:
        # Use in-memory fallback
        TRAINING_LOGS.setdefault(user_id, []).append(entry)
