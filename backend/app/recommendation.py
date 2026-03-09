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


def generate_daily_training_plan(weakness, user_skills, weak_foot_ability=5):
    """
    Generate one training session.

    weakness: str — the KNN-predicted weakest skill (always one of the 5 core skills)
    user_skills: dict — skill scores. May contain 5 or 6 keys. If ball_control is
                 present it will receive 1 drill automatically. The KNN weakness
                 skill receives 2 drills; all others receive 1.
    weak_foot_ability: int (1–10) — adjusts effective difficulty for shooting drills.
                 Uses the lower of the shooting score and weak_foot_ability so that a
                 player with a weaker second foot receives appropriately easier shooting
                 drills even if their general shooting rating is higher.

    Returns a dict: { skill: [drill_dict, ...], ... }
    """
    plan = defaultdict(list)

    for skill, score in user_skills.items():
        # weak_foot_ability adjusts effective shooting drill difficulty only.
        if skill == "shooting":
            effective_score = min(score, weak_foot_ability)
        else:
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


def generate_weekly_plan(weakness, user_skills, frequency=3, weak_foot_ability=5):
    """
    Generate a weekly plan of `frequency` individual sessions (1–5).

    Applies an alternating focus structure across the week:
    - Even-indexed sessions (0, 2, 4) focus on the KNN-predicted primary weakness
      (2 drills on the weakness skill, 1 on all others).
    - Odd-indexed sessions (1, 3) shift focus to the second-weakest skill.
      This ensures variety across the week while still targeting the player's
      weakest areas, following progressive overload principles.

    weakness: str — KNN-predicted weakest skill (one of the 5 core skills)
    user_skills: dict — all skill scores including ball_control if present
    frequency: int (1–5) — number of sessions to generate
    weak_foot_ability: int (1–10) — passed through to shooting difficulty adjustment

    Returns: list of session dicts, length == frequency
    """
    # Determine the second weakest among the 5 core KNN skills only.
    # ball_control is always given 1 drill per session regardless.
    core_skill_keys = ["shooting", "passing", "dribbling", "pace", "stamina"]
    core_scores = {k: user_skills[k] for k in core_skill_keys if k in user_skills}

    sorted_skills = sorted(core_scores.items(), key=lambda x: x[1])
    # sorted_skills[0] is the weakest (== weakness), sorted_skills[1] is second weakest
    second_weakness = sorted_skills[1][0] if len(sorted_skills) > 1 else weakness

    sessions = []
    for i in range(frequency):
        # Alternate focus: primary weakness on even sessions, second weakness on odd.
        current_focus = weakness if i % 2 == 0 else second_weakness
        session = generate_daily_training_plan(
            current_focus,
            user_skills,
            weak_foot_ability=weak_foot_ability,
        )
        sessions.append(session)
    return sessions
