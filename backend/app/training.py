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

# in-memory store used for demo and as fallback; would normally back to a real database
TRAINING_LOGS: Dict[str, List[Dict]] = {}


def _clamp(value: float) -> float:
    return max(1.0, min(10.0, value))


def get_bad_streak_from_history(user_id: str, skill: str) -> int:
    """
    Count consecutive recent sessions where the player underperformed (ratio < 0.8)
    for a given skill. Reads from Supabase so it survives server restarts.
    Falls back to 0 if Supabase is unavailable.
    """
    if not supabase_client or not user_id or user_id == "anonymous":
        return 0
    try:
        result = supabase_client.table("training_sessions") \
            .select("drill_results") \
            .eq("user_id", user_id) \
            .order("timestamp", desc=True) \
            .limit(3) \
            .execute()

        streak = 0
        for session in result.data:
            skill_results = [
                dr for dr in session.get("drill_results", [])
                if dr.get("skill") == skill
            ]
            if not skill_results:
                break
            # Check if any drill for this skill was underperformed
            underperformed = False
            for dr in skill_results:
                if dr.get("metric") == "accuracy" and dr.get("target", 0) > 0:
                    benchmark = dr.get("benchmark", 0.70)
                    player_acc = dr.get("actual", 0) / dr.get("target", 1)
                    ratio = player_acc / benchmark
                    if ratio < 0.8:
                        underperformed = True
                elif dr.get("metric") == "time" and dr.get("actual", 0) > 0:
                    timed = dr.get("timed_metric", "speed")
                    if timed == "speed":
                        ratio = dr.get("target", 60) / dr.get("actual", 1)
                    else:
                        ratio = dr.get("actual", 1) / dr.get("target", 60)
                    if ratio < 0.8:
                        underperformed = True
            if underperformed:
                streak += 1
            else:
                break  # streak must be consecutive
        return streak
    except Exception as e:
        print(f"[WARNING] Could not compute bad streak: {e}")
        return 0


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
        if dr.metric == "accuracy":
            if dr.target == 0:
                continue
            player_accuracy = dr.actual / dr.target
            benchmark = getattr(dr, "benchmark", 0.70)
            if benchmark == 0:
                continue
            ratio = player_accuracy / benchmark

        elif dr.metric == "time":
            if dr.actual == 0:
                continue
            timed_metric = getattr(dr, "timed_metric", "speed")
            if timed_metric == "endurance":
                ratio = dr.actual / dr.target   # more time = better
            else:
                ratio = dr.target / dr.actual   # less time = better
        else:
            continue

        ratios_by_skill[dr.skill].append(ratio)

    for skill, ratios in ratios_by_skill.items():
        avg_ratio = sum(ratios) / len(ratios)

        # Use a flat weight of 0.15 per session regardless of how many drills
        # were logged for this skill. The previous formula (0.2 / len(ratios))
        # accidentally penalised the weakness skill for having more drills —
        # 2 weakness drills gave weight=0.1, while 1 non-weakness drill gave
        # weight=0.2. A flat weight ensures the skill you train most does not
        # advance slower than skills you train less.
        # Max gain per session is capped at 0.3 to prevent unrealistically large
        # jumps from a single outstanding session.
        FLAT_WEIGHT = 0.15
        MAX_DELTA = 0.3

        if avg_ratio >= 1.0:
            # Above target — skill improves proportionally, capped at MAX_DELTA
            delta = min((avg_ratio - 1.0) * FLAT_WEIGHT, MAX_DELTA)

        elif avg_ratio < 0.80:
            # Significant underperformance — only decrease after 3 consecutive
            # bad sessions, matching the threshold in get_bad_streak_from_history
            streak = get_bad_streak_from_history(user_id, skill)
            delta = (avg_ratio - 1.0) * FLAT_WEIGHT if streak >= 3 else 0.0

        else:
            # Grace zone (0.80–0.99): slight underperformance, no change.
            delta = 0.0

        old_value = updated.get(skill, 1.0)
        new_value = _clamp(old_value + delta)
        updated[skill] = new_value
        changes[skill] = round(new_value - old_value, 3)

        if changes[skill] > 0:
            insights.append(f"{skill.capitalize()} improved by {changes[skill]:.2f}.")
        elif changes[skill] < 0:
            insights.append(
                f"{skill.capitalize()} decreased by {abs(changes[skill]):.2f} "
                f"after consistently underperforming."
            )

    return updated, changes, insights


def record_session(
    user_id: str,
    user_skills: Dict[str, float],
    drill_results: List[DrillResult],
    focus_skill: Optional[str] = None,
) -> None:
    entry = {
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "user_skills": user_skills.copy(),
        "drill_results": [dr.model_dump() for dr in drill_results],
        "focus_skill": focus_skill,
    }
    
    # Try to persist to Supabase if available
    if supabase_client:
        try:
            supabase_client.table("training_sessions").insert({
                "user_id": user_id,
                "user_skills": user_skills,
                "drill_results": [dr.model_dump() for dr in drill_results],
                "focus_skill": focus_skill,
            }).execute()
        except Exception as e:
            print(f"[WARNING] Failed to write to Supabase: {e}")
            # Fall back to in-memory
            TRAINING_LOGS.setdefault(user_id, []).append(entry)
    else:
        # Use in-memory fallback
        TRAINING_LOGS.setdefault(user_id, []).append(entry)
