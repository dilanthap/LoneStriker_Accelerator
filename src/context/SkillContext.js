import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";
import { fetchHistory } from "../lib/api";

// persistent storage key
const STORAGE_KEY = "user_skills";

const defaultSkills = {
  shooting: 1,
  passing: 1,
  dribbling: 1,
  pace: 1,
  stamina: 1,
  ball_control: 1,
  weak_foot_ability: 5,
};

const SkillContext = createContext(null);

function clamp(value) {
  const n = Number(value);
  if (isNaN(n)) return defaultSkills.shooting;
  return Math.max(1, Math.min(10, n));
}

function normalize(obj) {
  const out = { ...defaultSkills };
  Object.keys(out).forEach((k) => {
    if (typeof obj[k] === "number") {
      out[k] = Math.round(clamp(obj[k]));
    }
  });
  return out;
}

export const SkillProvider = ({ children }) => {
  const [skills, rawSetSkills] = useState(defaultSkills);

  // Load skills on mount: try AsyncStorage first, fall back to latest session
  useEffect(() => {
    (async () => {
      try {
        const json = await AsyncStorage.getItem(STORAGE_KEY);
        if (json) {
          const parsed = JSON.parse(json);
          setSkills(normalize(parsed));
          return; // local data found — no need to fetch from backend
        }

        // No local data — try to restore from most recent Supabase session
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData?.user?.id;
        if (!userId) return;

        const history = await fetchHistory(userId);
        if (Array.isArray(history) && history.length > 0) {
          // history is ordered newest first
          const latestSkills = history[0].user_skills;
          if (latestSkills) {
            setSkills(normalize(latestSkills));
          }
        }
      } catch (e) {
        console.log("[SkillContext] failed to load skills", e);
      }
    })();
  }, []);

  // persist whenever skills change
  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(skills)).catch((e) => {
      console.log("[SkillContext] failed to save skills", e);
    });
  }, [skills]);

  const setSkill = (key, value) => {
    rawSetSkills((prev) => {
      const v = Math.round(clamp(value));
      if (prev[key] === v) return prev;
      return { ...prev, [key]: v };
    });
  };

  // exported setter that normalizes its argument to whole numbers
  const setSkills = (obj) => {
    rawSetSkills((prev) => {
      if (!obj || typeof obj !== "object") return prev;
      const normalized = normalize(obj);
      // shallow compare
      const changed = Object.keys(normalized).some(
        (k) => normalized[k] !== prev[k]
      );
      return changed ? normalized : prev;
    });
  };

  return (
    <SkillContext.Provider value={{ skills, setSkill, setSkills }}>
      {children}
    </SkillContext.Provider>
  );
};

export const useSkills = () => {
  const ctx = useContext(SkillContext);
  if (!ctx) {
    throw new Error("useSkills must be used within a SkillProvider");
  }
  return ctx;
};
