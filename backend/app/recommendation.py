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
        available_drills = DRILLS[skill][difficulty]

        if skill == weakness:
            # Take BOTH drills for the weakness
            plan[skill].extend(available_drills)
        else:
            # Take ONE random drill for non-weakness skills
            plan[skill].append(random.choice(available_drills))

    return dict(plan)
