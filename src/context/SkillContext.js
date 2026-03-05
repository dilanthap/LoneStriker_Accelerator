import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// persistent storage key
const STORAGE_KEY = "user_skills";

const defaultSkills = {
  shooting: 1,
  passing: 1,
  dribbling: 1,
  pace: 1,
  stamina: 1,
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
  const [skills, setSkills] = useState(defaultSkills);

  // load on mount
  useEffect(() => {
    (async () => {
      try {
        const json = await AsyncStorage.getItem(STORAGE_KEY);
        if (json) {
          const parsed = JSON.parse(json);
          setSkills(normalize(parsed));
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
    setSkills((prev) => {
      const v = Math.round(clamp(value));
      if (prev[key] === v) return prev;
      return { ...prev, [key]: v };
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
