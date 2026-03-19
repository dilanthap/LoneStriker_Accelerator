"""
test_all.py — Lone Striker Accelerator: Complete Backend Test Suite
====================================================================
Covers all unit test cases defined in the project's test documentation.

HOW TO RUN:
    cd backend
    pytest test_all.py -v

    # Run a specific module only:
    pytest test_all.py -v -k "difficulty"
    pytest test_all.py -v -k "knn"
    pytest test_all.py -v -k "progression"
    pytest test_all.py -v -k "recommendation"
    pytest test_all.py -v -k "validation"
    pytest test_all.py -v -k "api"
"""

import os
import sys

# ── Path setup ──────────────────────────────────────────────────────────────
# Ensure 'app' package is importable when running from the backend directory.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Stub Supabase credentials so training.py initialises supabase_client = None
# (avoids any real network calls during testing).
os.environ.setdefault("SUPABASE_URL", "")
os.environ.setdefault("SUPABASE_SERVICE_KEY", "")

import pytest
import joblib
import pandas as pd
from unittest.mock import patch
from fastapi.testclient import TestClient

from app.recommendation import skill_to_difficulty, generate_daily_training_plan, generate_weekly_plan
from app.training import update_attributes, _clamp
from app.models import DrillResult, PlayerInput
from app.main import app

# ── Shared fixtures ─────────────────────────────────────────────────────────

client = TestClient(app)

# Load the KNN model directly for isolated prediction tests.
_MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "knn_Model")
knn = joblib.load(os.path.join(_MODEL_DIR, "striker_knn_model.pkl"))
SKILLS = ["shooting", "passing", "dribbling", "pace", "stamina"]

BASE_SKILLS = {
    "shooting": 5, "passing": 5, "dribbling": 5,
    "pace": 5, "stamina": 5, "ball_control": 5,
}

FULL_SKILLS = {
    "shooting": 5, "passing": 5, "dribbling": 5,
    "pace": 5, "stamina": 5, "ball_control": 5,
    "weak_foot_ability": 5,
}


def _predict(skill_dict: dict) -> str:
    """Run KNN prediction on a skill dictionary."""
    df = pd.DataFrame([skill_dict])[SKILLS]
    return knn.predict(df)[0]


def _predict_proba(skill_dict: dict) -> dict:
    """Return per-class confidence scores for a skill dictionary."""
    df = pd.DataFrame([skill_dict])[SKILLS]
    proba = knn.predict_proba(df)[0]
    return {label: round(float(p), 2) for label, p in zip(knn.classes_, proba)}


def _acc(skill, actual, target, benchmark, name=None):
    """Construct an accuracy-metric DrillResult."""
    return DrillResult(
        skill=skill, metric="accuracy",
        actual=actual, target=target,
        benchmark=benchmark, drill_name=name,
    )


def _time(skill, actual, target, timed_metric="speed", name=None):
    """Construct a time-metric DrillResult."""
    return DrillResult(
        skill=skill, metric="time",
        actual=actual, target=target,
        timed_metric=timed_metric, drill_name=name,
    )


# ═══════════════════════════════════════════════════════════════════════════
# MODULE 1 — Difficulty Tier Mapping  (DM-01 to DM-07)
# ═══════════════════════════════════════════════════════════════════════════

class TestDifficultyMapping:
    """skill_to_difficulty() maps a 1-10 score to easy / medium / hard."""

    def test_DM01_minimum_score_is_easy(self):
        assert skill_to_difficulty(1) == "easy"

    def test_DM02_top_of_easy_tier(self):
        assert skill_to_difficulty(3) == "easy"

    def test_DM03_bottom_of_medium_tier(self):
        assert skill_to_difficulty(4) == "medium"

    def test_DM04_mid_range_is_medium(self):
        assert skill_to_difficulty(5) == "medium"

    def test_DM05_top_of_medium_tier(self):
        assert skill_to_difficulty(7) == "medium"

    def test_DM06_bottom_of_hard_tier(self):
        assert skill_to_difficulty(8) == "hard"

    def test_DM07_maximum_score_is_hard(self):
        assert skill_to_difficulty(10) == "hard"


# ═══════════════════════════════════════════════════════════════════════════
# MODULE 2 — KNN Model Predictions  (KNN-01 to KNN-08)
# ═══════════════════════════════════════════════════════════════════════════

class TestKNNPredictions:
    """KNN model correctly identifies the weakest skill in a player profile."""

    def test_KNN01_clear_shooting_weakness(self):
        result = _predict({"shooting": 3, "passing": 7, "dribbling": 6, "pace": 8, "stamina": 7})
        assert result == "shooting"

    def test_KNN02_clear_pace_weakness(self):
        result = _predict({"shooting": 8, "passing": 6, "dribbling": 5, "pace": 4, "stamina": 9})
        assert result == "pace"

    def test_KNN03_clear_stamina_weakness(self):
        # Verified from training notebook sample output
        result = _predict({"shooting": 6, "passing": 7, "dribbling": 5, "pace": 8, "stamina": 4})
        assert result == "stamina"

    def test_KNN04_shooting_identified_from_notebook_sample(self):
        # Verified from training notebook sample output
        result = _predict({"shooting": 5, "passing": 5, "dribbling": 7, "pace": 9, "stamina": 6})
        assert result == "shooting"

    def test_KNN05_pace_weakest_in_high_overall_profile(self):
        result = _predict({"shooting": 9, "passing": 8, "dribbling": 9, "pace": 7, "stamina": 8})
        assert result == "pace"

    def test_KNN06_uniform_skills_returns_valid_class(self):
        # All equal — KNN must still return a valid skill class using neighbour voting
        result = _predict({"shooting": 5, "passing": 5, "dribbling": 5, "pace": 5, "stamina": 5})
        assert result in SKILLS

    def test_KNN07_high_confidence_when_weakness_is_unambiguous(self):
        # shooting=4 vs all others 6–8 → model should assign near-100% to shooting
        confidence = _predict_proba({"shooting": 4, "passing": 7, "dribbling": 5, "pace": 8, "stamina": 6})
        assert confidence["shooting"] >= 0.90, (
            f"Expected high confidence for shooting, got {confidence}"
        )

    def test_KNN08_distributed_confidence_when_two_skills_are_equal_lows(self):
        # Two equally low skills → confidence should be split (neither at 1.0)
        confidence = _predict_proba({"shooting": 4, "passing": 4, "dribbling": 7, "pace": 8, "stamina": 6})
        max_confidence = max(confidence.values())
        assert max_confidence < 1.0, (
            f"Expected split confidence, but got {confidence}"
        )


# ═══════════════════════════════════════════════════════════════════════════
# MODULE 3 — Skill Progression Algorithm  (SP-01 to SP-15)
# ═══════════════════════════════════════════════════════════════════════════

class TestSkillProgression:
    """
    update_attributes() applies three-zone logic:
      ratio >= 1.0        → positive delta (capped at 0.3)
      0.80 <= ratio < 1.0 → grace zone, no change
      ratio < 0.80        → decrease only after 3 consecutive bad sessions
    """

    # ── Accuracy drills ─────────────────────────────────────────────────

    def test_SP01_above_target_skill_increases(self):
        # actual=7.5, target=10, benchmark=0.50 → ratio = (7.5/10)/0.50 = 1.5
        # delta = (1.5 - 1.0) * 0.15 = 0.075
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=7.5, target=10, benchmark=0.50)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert round(changes.get("shooting", 0), 4) == pytest.approx(0.075, abs=1e-4)
        assert updated["shooting"] > skills["shooting"]

    def test_SP02_large_over_performance_delta_capped_at_0_3(self):
        # actual=10, target=10, benchmark=0.20 → ratio = (10/10)/0.20 = 5.0
        # delta = min((5.0 - 1.0) * 0.15, 0.3) = min(0.6, 0.3) = 0.3
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=10, target=10, benchmark=0.20)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("shooting", 0) == pytest.approx(0.3, abs=1e-4)

    def test_SP03_exactly_at_target_produces_zero_delta(self):
        # actual=7, target=10, benchmark=0.70 → ratio = (7/10)/0.70 = 1.0
        # delta = (1.0 - 1.0) * 0.15 = 0.0
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=7, target=10, benchmark=0.70)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("shooting", 0) == pytest.approx(0.0, abs=1e-4)

    def test_SP04_grace_zone_ratio_085_produces_no_change(self):
        # actual=8.5, target=10, benchmark=1.0 → ratio = (8.5/10)/1.0 = 0.85
        # 0.80 <= 0.85 < 1.0 → grace zone → no change
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=8.5, target=10, benchmark=1.0)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("shooting", 0) == pytest.approx(0.0, abs=1e-4)

    def test_SP05_grace_zone_lower_boundary_080_produces_no_change(self):
        # actual=8.0, target=10, benchmark=1.0 → ratio = 0.80
        # Code: elif avg_ratio < 0.80 — so 0.80 is NOT in the decrease zone
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=8.0, target=10, benchmark=1.0)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("shooting", 0) == pytest.approx(0.0, abs=1e-4)

    def test_SP06_below_grace_zone_streak_less_than_3_no_decrease(self):
        # actual=7.0, target=10, benchmark=1.0 → ratio = 0.70
        # Anonymous user → get_bad_streak returns 0 → decrease blocked
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=7.0, target=10, benchmark=1.0)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("shooting", 0) == pytest.approx(0.0, abs=1e-4)

    def test_SP07_below_grace_zone_streak_3_decrease_applied(self):
        # actual=7.0, target=10, benchmark=1.0 → ratio = 0.70
        # Mock streak=3 → delta = (0.70 - 1.0) * 0.15 = -0.045
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=7.0, target=10, benchmark=1.0)]
        with patch("app.training.get_bad_streak_from_history", return_value=3):
            updated, changes, _ = update_attributes(skills, dr, user_id="test-user")
        assert changes.get("shooting", 0) == pytest.approx(-0.045, abs=1e-4)
        assert updated["shooting"] < skills["shooting"]

    def test_SP08_skill_at_minimum_clamp_prevents_further_decrease(self):
        # Skill already at 1.0; ratio=0.50 → would decrease, but clamp holds at 1.0
        skills = {**BASE_SKILLS, "shooting": 1}
        dr = [_acc("shooting", actual=5.0, target=10, benchmark=1.0)]
        with patch("app.training.get_bad_streak_from_history", return_value=3):
            updated, changes, _ = update_attributes(skills, dr, user_id="test-user")
        assert updated["shooting"] >= 1.0

    def test_SP09_skill_at_maximum_clamp_prevents_further_increase(self):
        # Skill at 10.0; delta=0.3 → _clamp(10.3) = 10.0
        skills = {**BASE_SKILLS, "shooting": 10}
        dr = [_acc("shooting", actual=10, target=10, benchmark=0.20)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert updated["shooting"] == pytest.approx(10.0, abs=1e-4)

    # ── Time drills (speed metric) ───────────────────────────────────────

    def test_SP10_speed_drill_faster_than_target_yields_positive_delta(self):
        # actual=25s, target=30s → ratio = 30/25 = 1.2
        # delta = (1.2 - 1.0) * 0.15 = 0.03
        skills = {**BASE_SKILLS}
        dr = [_time("dribbling", actual=25, target=30, timed_metric="speed")]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("dribbling", 0) == pytest.approx(0.03, abs=1e-4)

    def test_SP11_speed_drill_slower_than_target_below_grace_zone_no_decrease_anon(self):
        # actual=40s, target=30s → ratio = 30/40 = 0.75 (below 0.80)
        # Anonymous user (streak=0) → decrease blocked by streak guard
        skills = {**BASE_SKILLS}
        dr = [_time("dribbling", actual=40, target=30, timed_metric="speed")]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("dribbling", 0) == pytest.approx(0.0, abs=1e-4)

    # ── Time drills (endurance metric) ──────────────────────────────────

    def test_SP12_endurance_drill_longer_than_target_yields_positive_delta(self):
        # actual=1500s, target=1200s → ratio = 1500/1200 = 1.25
        # delta = (1.25 - 1.0) * 0.15 = 0.0375
        skills = {**BASE_SKILLS}
        dr = [_time("stamina", actual=1500, target=1200, timed_metric="endurance")]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        # Code stores round(new - old, 3); 0.0375 rounds to 0.037 via Python's banker's rounding
        assert changes.get("stamina", 0) == pytest.approx(0.0375, abs=1e-3)

    def test_SP13_accuracy_at_exact_benchmark_produces_zero_delta(self):
        # actual=7, target=10, benchmark=0.70 → ratio = 1.0 → delta=0
        skills = {**BASE_SKILLS}
        dr = [_acc("passing", actual=7, target=10, benchmark=0.70)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("passing", 0) == pytest.approx(0.0, abs=1e-4)

    def test_SP14_zero_target_drill_is_skipped_without_crash(self):
        # target=0 triggers the division guard → drill skipped → no skill change
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=5, target=0, benchmark=0.70)]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        assert changes.get("shooting", 0) == pytest.approx(0.0, abs=1e-4)

    def test_SP15_two_weakness_drills_averaged_before_update(self):
        # Drill 1: actual=8.4, target=7, benchmark=1.0 → ratio = 1.2
        # Drill 2: actual=6.3, target=7, benchmark=1.0 → ratio = 0.9
        # avg = (1.2 + 0.9) / 2 = 1.05 → delta = (1.05 - 1.0) * 0.15 = 0.0075
        skills = {**BASE_SKILLS}
        dr = [
            _acc("shooting", actual=8.4, target=7, benchmark=1.0),
            _acc("shooting", actual=6.3, target=7, benchmark=1.0),
        ]
        updated, changes, _ = update_attributes(skills, dr, user_id=None)
        # Code stores round(new - old, 3); floating-point gives 0.008 after rounding
        assert changes.get("shooting", 0) == pytest.approx(0.0075, abs=1e-3)


# ═══════════════════════════════════════════════════════════════════════════
# MODULE 3 — _clamp() helper  (direct tests)
# ═══════════════════════════════════════════════════════════════════════════

class TestClampHelper:
    """_clamp() constrains any value to [1.0, 10.0]."""

    def test_value_below_1_clamped_to_1(self):
        assert _clamp(0.5) == 1.0

    def test_value_above_10_clamped_to_10(self):
        assert _clamp(10.5) == 10.0

    def test_value_within_range_unchanged(self):
        assert _clamp(5.5) == 5.5

    def test_exactly_1_unchanged(self):
        assert _clamp(1.0) == 1.0

    def test_exactly_10_unchanged(self):
        assert _clamp(10.0) == 10.0


# ═══════════════════════════════════════════════════════════════════════════
# MODULE 4 — Recommendation Engine  (RE-01 to RE-07)
# ═══════════════════════════════════════════════════════════════════════════

class TestRecommendationEngine:
    """
    generate_daily_training_plan() returns skill-keyed drill lists.
    Weakness skill → 2 drills. All others → 1 drill.
    Difficulty tier matches skill_to_difficulty(score).
    """

    def test_RE01_weakness_skill_gets_2_drills_at_correct_difficulty(self):
        plan = generate_daily_training_plan("shooting", {"shooting": 5})
        drills = plan.get("shooting", [])
        assert len(drills) == 2
        for d in drills:
            assert d["difficulty"] == "medium"

    def test_RE02_non_weakness_skill_gets_1_drill(self):
        plan = generate_daily_training_plan("shooting", {"shooting": 5, "passing": 5})
        assert len(plan.get("passing", [])) == 1

    def test_RE03_low_score_maps_to_easy_drills_for_weakness(self):
        plan = generate_daily_training_plan("pace", {"pace": 2})
        drills = plan.get("pace", [])
        assert len(drills) == 2
        for d in drills:
            assert d["difficulty"] == "easy"

    def test_RE04_high_score_maps_to_hard_drills_for_weakness(self):
        plan = generate_daily_training_plan("stamina", {"stamina": 9})
        drills = plan.get("stamina", [])
        assert len(drills) == 2
        for d in drills:
            assert d["difficulty"] == "hard"

    def test_RE05_all_six_skills_produce_six_keys_in_plan(self):
        all_skills = {
            "shooting": 5, "passing": 5, "dribbling": 5,
            "pace": 5, "stamina": 5, "ball_control": 5,
        }
        plan = generate_daily_training_plan("dribbling", all_skills)
        assert set(plan.keys()) == set(all_skills.keys())

    def test_RE06_ball_control_included_despite_not_being_a_knn_feature(self):
        plan = generate_daily_training_plan("shooting", {"shooting": 5, "ball_control": 5})
        assert "ball_control" in plan
        assert len(plan["ball_control"]) == 1

    def test_RE07_hard_tier_shooting_weakness_returns_2_drills(self):
        # DRILLS["shooting"]["hard"] has 2 entries — no fallback needed
        plan = generate_daily_training_plan("shooting", {"shooting": 10})
        drills = plan.get("shooting", [])
        assert len(drills) == 2

    def test_RE08_generate_weekly_plan_returns_correct_session_count(self):
        plan = generate_weekly_plan("shooting", BASE_SKILLS, frequency=4)
        assert len(plan) == 4

    def test_RE09_weekly_plan_each_session_is_a_dict(self):
        plan = generate_weekly_plan("stamina", BASE_SKILLS, frequency=3)
        for session in plan:
            assert isinstance(session, dict)
            assert len(session) > 0


# ═══════════════════════════════════════════════════════════════════════════
# MODULE 9 — Pydantic Schema Validation via API  (PV-01 to PV-08)
# ═══════════════════════════════════════════════════════════════════════════

VALID_PAYLOAD = {
    "shooting": 5, "passing": 5, "dribbling": 5,
    "pace": 5, "stamina": 5, "ball_control": 5,
    "weak_foot_ability": 5, "preferred_training_frequency": 3,
}


class TestPydanticValidation:
    """PlayerInput schema enforces bounds on all fields."""

    def test_PV01_all_fields_valid_returns_200(self):
        r = client.post("/recommend", json=VALID_PAYLOAD)
        assert r.status_code == 200
        data = r.json()
        assert "weeklyPlan" in data
        assert "focus" in data

    def test_PV02_skill_below_minimum_returns_422(self):
        payload = {**VALID_PAYLOAD, "shooting": 0}
        r = client.post("/recommend", json=payload)
        assert r.status_code == 422

    def test_PV03_skill_above_maximum_returns_422(self):
        payload = {**VALID_PAYLOAD, "pace": 11}
        r = client.post("/recommend", json=payload)
        assert r.status_code == 422

    def test_PV04_non_integer_skill_value_returns_422(self):
        payload = {**VALID_PAYLOAD, "stamina": "high"}
        r = client.post("/recommend", json=payload)
        assert r.status_code == 422

    def test_PV05_frequency_below_minimum_returns_422(self):
        payload = {**VALID_PAYLOAD, "preferred_training_frequency": 0}
        r = client.post("/recommend", json=payload)
        assert r.status_code == 422

    def test_PV06_frequency_above_maximum_returns_422(self):
        payload = {**VALID_PAYLOAD, "preferred_training_frequency": 6}
        r = client.post("/recommend", json=payload)
        assert r.status_code == 422

    def test_PV07_missing_required_field_returns_422(self):
        payload = {k: v for k, v in VALID_PAYLOAD.items() if k != "shooting"}
        r = client.post("/recommend", json=payload)
        assert r.status_code == 422

    def test_PV08_optional_ball_control_omitted_defaults_to_5(self):
        payload = {k: v for k, v in VALID_PAYLOAD.items() if k != "ball_control"}
        r = client.post("/recommend", json=payload)
        assert r.status_code == 200


# ═══════════════════════════════════════════════════════════════════════════
# MODULE 8 — API Endpoint Integration Tests
# ═══════════════════════════════════════════════════════════════════════════

VALID_SESSION_PAYLOAD = {
    "user_id": "test-user-123",
    "user_skills": {
        "shooting": 5, "passing": 5, "dribbling": 5,
        "pace": 5, "stamina": 5, "ball_control": 5,
        "weak_foot_ability": 5, "preferred_training_frequency": 3,
    },
    "drill_results": [
        {
            "skill": "shooting",
            "metric": "accuracy",
            "actual": 7,
            "target": 10,
            "benchmark": 0.70,
            "drill_name": "Shot placement drill",
        }
    ],
    "focus_skill": "shooting",
}


class TestAPIEndpoints:
    """FastAPI endpoint integration tests via TestClient."""

    # ── /recommend ──────────────────────────────────────────────────────

    def test_API01_recommend_returns_weekly_plan_structure(self):
        r = client.post("/recommend", json=VALID_PAYLOAD)
        assert r.status_code == 200
        data = r.json()
        assert "weeklyPlan" in data
        assert "focus" in data
        assert "confidence_scores" in data
        assert "skills" in data

    def test_API02_recommend_weekly_plan_length_matches_frequency(self):
        payload = {**VALID_PAYLOAD, "preferred_training_frequency": 4}
        r = client.post("/recommend", json=payload)
        assert r.status_code == 200
        assert len(r.json()["weeklyPlan"]) == 4

    def test_API03_recommend_confidence_scores_sum_to_1(self):
        r = client.post("/recommend", json=VALID_PAYLOAD)
        scores = r.json()["confidence_scores"]
        total = sum(scores.values())
        assert total == pytest.approx(1.0, abs=0.01)

    def test_API04_recommend_focus_is_valid_skill_class(self):
        r = client.post("/recommend", json=VALID_PAYLOAD)
        focus = r.json()["focus"].lower()
        assert focus in SKILLS

    # ── /log-session ─────────────────────────────────────────────────────

    def test_API05_log_session_returns_200_with_updated_attributes(self):
        r = client.post("/log-session", json=VALID_SESSION_PAYLOAD)
        assert r.status_code == 200
        data = r.json()
        assert "updated_attributes" in data
        assert "attribute_changes" in data
        assert "insight" in data

    def test_API06_log_session_updated_attributes_within_bounds(self):
        r = client.post("/log-session", json=VALID_SESSION_PAYLOAD)
        attrs = r.json()["updated_attributes"]
        for skill, value in attrs.items():
            assert 1.0 <= value <= 10.0, f"{skill}={value} out of bounds"

    def test_API07_log_session_at_benchmark_produces_no_change(self):
        # actual=7, target=10, benchmark=0.70 → ratio=1.0 → change=0
        payload = {
            **VALID_SESSION_PAYLOAD,
            "drill_results": [
                {"skill": "shooting", "metric": "accuracy",
                 "actual": 7, "target": 10, "benchmark": 0.70}
            ],
        }
        r = client.post("/log-session", json=payload)
        assert r.status_code == 200
        changes = r.json()["attribute_changes"]
        assert changes.get("shooting", 0.0) == pytest.approx(0.0, abs=1e-4)

    def test_API08_log_session_above_benchmark_produces_positive_change(self):
        # actual=9, target=10, benchmark=0.50 → ratio=1.8 → positive delta
        payload = {
            **VALID_SESSION_PAYLOAD,
            "drill_results": [
                {"skill": "shooting", "metric": "accuracy",
                 "actual": 9, "target": 10, "benchmark": 0.50}
            ],
        }
        r = client.post("/log-session", json=payload)
        assert r.status_code == 200
        changes = r.json()["attribute_changes"]
        assert changes.get("shooting", 0.0) > 0

    # ── /history ─────────────────────────────────────────────────────────

    def test_API09_history_endpoint_returns_200(self):
        r = client.get("/history?user_id=test-user-123")
        assert r.status_code == 200

    def test_API10_history_returns_list(self):
        r = client.get("/history?user_id=test-user-123")
        assert isinstance(r.json(), list)

    def test_API11_history_anonymous_user_returns_200(self):
        r = client.get("/history")
        assert r.status_code == 200

    # ── DELETE /history/{session_id} ─────────────────────────────────────

    def test_API12_delete_session_returns_200_with_status_deleted(self):
        # With supabase_client=None, the in-memory fallback returns {"status": "deleted"}
        r = client.delete("/history/some-session-id?user_id=test-user-123")
        assert r.status_code == 200
        assert r.json() == {"status": "deleted"}

    def test_API13_delete_session_accepts_encoded_user_id(self):
        r = client.delete("/history/abc123?user_id=user%40example.com")
        assert r.status_code == 200

    # ── DELETE /user/{user_id} ────────────────────────────────────────────

    def test_API14_delete_user_returns_200_with_status_deleted(self):
        # With supabase_client=None, clears in-memory logs and returns {"status": "deleted"}
        r = client.delete("/user/test-user-123")
        assert r.status_code == 200
        assert r.json() == {"status": "deleted"}

    def test_API15_delete_user_clears_in_memory_training_logs(self):
        from app.training import TRAINING_LOGS
        TRAINING_LOGS["temp-user"] = [{"session": "data"}]
        r = client.delete("/user/temp-user")
        assert r.status_code == 200
        assert "temp-user" not in TRAINING_LOGS


# ═══════════════════════════════════════════════════════════════════════════
# MODULE 3 — Edge Cases: Insight messages
# ═══════════════════════════════════════════════════════════════════════════

class TestProgressionInsights:
    """update_attributes() returns human-readable insight strings on change."""

    def test_insight_generated_on_skill_increase(self):
        # ratio > 1.0 → skill increases → insight contains "improved"
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=9, target=10, benchmark=0.50)]
        _, _, insights = update_attributes(skills, dr, user_id=None)
        assert any("improved" in msg.lower() for msg in insights)

    def test_insight_generated_on_skill_decrease(self):
        # ratio < 0.80, streak=3 → skill decreases → insight mentions decrease
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=5, target=10, benchmark=1.0)]
        with patch("app.training.get_bad_streak_from_history", return_value=3):
            _, _, insights = update_attributes(skills, dr, user_id="test-user")
        assert any("decreased" in msg.lower() for msg in insights)

    def test_no_insight_in_grace_zone(self):
        # ratio in 0.80-0.99 → no change → empty insights list
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=8.5, target=10, benchmark=1.0)]
        _, _, insights = update_attributes(skills, dr, user_id=None)
        assert insights == []

    def test_no_insight_with_no_meaningful_change(self):
        # ratio exactly 1.0 → delta=0 → no insight
        skills = {**BASE_SKILLS}
        dr = [_acc("shooting", actual=7, target=10, benchmark=0.70)]
        _, _, insights = update_attributes(skills, dr, user_id=None)
        assert insights == []
