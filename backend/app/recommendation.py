# ensure package imports work regardless of working directory; the
# same path logic in main.py guarantees that "app" can be imported.
from app.drills import DRILLS
from collections import defaultdict
import random


def skill_to_difficulty(score):
    """
    Convert 1–10 self-rating to difficulty level
    """
    if score <= 3:
        return "easy"
    elif score <= 7:
        return "medium"
    else:
        return "hard"


def generate_daily_training_plan(weakness, user_skills):
    """
    weakness: str (e.g. 'dribbling')
    user_skills: dict {skill: score}

    Returns:
    - 2 drills for weakness
    - 1 drill for every other attribute
    """

    plan = defaultdict(list)

    for skill, score in user_skills.items():
        difficulty = skill_to_difficulty(score)
        preferred_drills = DRILLS[skill][difficulty]

        if skill == weakness:
            num_needed = 2
        else:
            num_needed = 1

        selected_drills = []

        # First, try to select from preferred difficulty
        if len(preferred_drills) >= num_needed:
            selected_drills = random.sample(preferred_drills, num_needed)
        else:
            selected_drills = preferred_drills[:]
            remaining_needed = num_needed - len(selected_drills)

            # Fallback to other difficulties
            other_drills = []
            for diff in ["easy", "medium", "hard"]:
                if diff != difficulty:
                    other_drills.extend(DRILLS[skill][diff])

            if len(other_drills) >= remaining_needed:
                selected_drills.extend(random.sample(other_drills, remaining_needed))
            else:
                selected_drills.extend(other_drills)

        # Extract full drill dicts instead of just names
        plan[skill] = selected_drills

    return dict(plan)
