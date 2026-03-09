from app.drills import DRILLS
from collections import defaultdict
import random


def skill_to_difficulty(score):
    """
    Convert a 1–10 self-rating to a difficulty tier.
    """
    if score <= 3:
        return "easy"
    elif score <= 7:
        return "medium"
    else:
        return "hard"


def generate_daily_training_plan(weakness, user_skills):
    """
    Generate one training session.

    weakness: str — the KNN-predicted weakest skill (always one of the 5 core skills)
    user_skills: dict — skill scores. Skills without entries in DRILLS are skipped.
                 The KNN weakness skill receives 2 drills; all others receive 1.

    Returns a dict: { skill: [drill_dict, ...], ... }
    """
    plan = defaultdict(list)

    for skill, score in user_skills.items():
        effective_score = score

        difficulty = skill_to_difficulty(effective_score)
        preferred_drills = DRILLS.get(skill, {}).get(difficulty, [])

        num_needed = 2 if skill == weakness else 1

        selected_drills = []

        if len(preferred_drills) >= num_needed:
            selected_drills = random.sample(preferred_drills, num_needed)
        else:
            selected_drills = preferred_drills[:]
            remaining_needed = num_needed - len(selected_drills)
            other_drills = []
            for diff in ["easy", "medium", "hard"]:
                if diff != difficulty:
                    other_drills.extend(DRILLS.get(skill, {}).get(diff, []))
            if len(other_drills) >= remaining_needed:
                selected_drills.extend(random.sample(other_drills, remaining_needed))
            else:
                selected_drills.extend(other_drills)

        plan[skill] = selected_drills

    return dict(plan)


def generate_weekly_plan(weakness, user_skills, frequency=3):
    """
    Generate a weekly plan of `frequency` individual sessions (1–5).

    Every session targets the same KNN-predicted primary weakness so the
    player stays focused on their most limiting skill throughout the week.

    weakness: str — KNN-predicted weakest skill (one of the 5 core skills)
    user_skills: dict — all skill scores including ball_control if present
    frequency: int (1–5) — number of sessions to generate

    Returns: list of session dicts, length == frequency
    """
    sessions = []
    for _ in range(frequency):
        session = generate_daily_training_plan(weakness, user_skills)
        sessions.append(session)
    return sessions
