import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS } from "../theme/colors";

import { useSkills } from "../context/SkillContext";
import { fetchTrainingPlan, fetchHistory } from "../lib/api";
import { supabase } from "../lib/supabase";
import { useFocusEffect } from "@react-navigation/native";

// default mappings used when there is no plan
const DEFAULT_FOCUS_SUB = {
  shooting: "Weak Foot Finishing",
  passing: "Passing Accuracy",
  dribbling: "Close Control",
  pace: "Acceleration",
  stamina: "Endurance",
  ball_control: "Juggling & First Touch",
  weak_foot_ability: "Weak Foot Development",
};

const DEFAULT_DRILLS = {
  shooting: [
    "Weak Foot Wall Finishing",
    "Cone Slalom + Shot",
    "Passing Against Wall",
  ],
  passing: [
    "Passing Against Wall",
    "One-touch Passing",
    "Through Ball Practice",
  ],
  dribbling: [
    "Cone Slalom + Shot",
    "1v1 Dribbling",
    "Dribble Relay",
  ],
  pace: [
    "Sprint Intervals",
    "Shuttle Runs",
    "Acceleration Drills",
  ],
  stamina: [
    "Long Jog",
    "Interval Training",
    "High-Energy Drills",
  ],
  ball_control: [
    "Basic Juggling Challenge",
    "Stationary Ball Mastery",
    "Alternate-Foot Juggling",
  ],
  weak_foot_ability: [
    "Weak Foot Shooting Practice",
    "Weak Foot Passing Drills",
    "Weak Foot Dribbling Circuits",
  ],
};

// Skill display name lookup. Handles snake_case keys like ball_control.
const SKILL_LABELS = {
  shooting: "Shooting",
  passing: "Passing",
  dribbling: "Dribbling",
  pace: "Pace",
  stamina: "Stamina",
  ball_control: "Ball Control",
  weak_foot_ability: "Weak Foot",
};
const skillLabel = (s) =>
  SKILL_LABELS[s] ?? s.charAt(0).toUpperCase() + s.slice(1);

const PLAN_STORAGE_KEY = "last_training_plan";

function statusText(value) {
  if (value <= 3) return "Weak";
  if (value <= 6) return "Improving";
  return "Strong";
}

export default function DashboardScreen({ navigation }) {
  const { skills } = useSkills();
  const [plan, setPlan] = useState(null);
  const [planSkills, setPlanSkills] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sessionCount, setSessionCount] = useState(0);
  const [activeSession, setActiveSession] = useState(0);
  // Track which sessions in the current weekly plan have been completed.
  // Stored as a Set of session indices. Reset when a new plan is generated.
  const [completedSessions, setCompletedSessions] = useState(new Set());

  // Listen for session-completed events emitted by LogTrainingScreen.
  // Using an event emitter avoids passing functions as navigation params,
  // which React Navigation warns about as non-serializable state.
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      "lsa:sessionCompleted",
      ({ sessionIndex, updatedSkills }) => {
        setCompletedSessions((prev) => new Set([...prev, sessionIndex]));
        if (updatedSkills) setPlanSkills(updatedSkills);
      }
    );
    return () => sub.remove();
  }, []);

  const [userPrefs, setUserPrefs] = useState({
    trainingFrequency: 3,
  });

  // Load last generated plan from storage on mount
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(PLAN_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          setPlan(parsed);
          // Restore the skill snapshot so the drift check can compare against
          // the skills at the time the plan was generated. Without this,
          // planSkills stays null after a restart and stale plans never invalidate.
          if (parsed._planSkills) {
            setPlanSkills(parsed._planSkills);
          }
          // Restore completed sessions so the green outline persists across reloads.
          if (Array.isArray(parsed._completedSessions)) {
            setCompletedSessions(new Set(parsed._completedSessions));
          }
        }
      } catch (e) {
        // failed to load saved plan from storage
      }
    })();
  }, []);

  // Re-fetch session count every time this screen comes into focus
  useFocusEffect(
    useCallback(() => {
      const fetchSessionCount = async () => {
        try {
          const { data: userData } = await supabase.auth.getUser();
          const userId = userData?.user?.id;
          const data = await fetchHistory(userId);
          setSessionCount(Array.isArray(data) ? data.length : 0);
        } catch (err) {
          // failed to fetch session count
        }
      };
      fetchSessionCount();
    }, [])
  );

  // Invalidate cached plan if the user has updated their skill ratings
  // in Settings since the plan was generated.
  useFocusEffect(
    useCallback(() => {
      if (!planSkills) return;
      const drifted = Object.keys(skills).some(
        (k) => skills[k] !== planSkills[k]
      );
      if (drifted) {
        setPlan(null);
        setPlanSkills(null);
        AsyncStorage.removeItem(PLAN_STORAGE_KEY).catch(() => {});
      }
    }, [skills, planSkills])
  );

  // Reload user preferences every time the screen comes into focus.
  // Also invalidate the cached plan if the training frequency has changed
  // since the plan was generated, so the new session count is respected.
  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem("user_preferences")
        .then((saved) => {
          if (saved) {
            const prefs = JSON.parse(saved);
            const newFreq = prefs.trainingFrequency ?? 3;
            setUserPrefs({ trainingFrequency: newFreq });
            // Invalidate the plan if the session count no longer matches.
            setPlan((current) => {
              if (current?.weeklyPlan?.length !== newFreq) {
                setPlanSkills(null);
                AsyncStorage.removeItem(PLAN_STORAGE_KEY).catch(() => {});
                return null;
              }
              return current;
            });
          }
        })
        .catch(() => {});
    }, [])
  );

  useEffect(() => {
    if (!plan) return;
    // Persist the plan with a _planSkills snapshot so we can detect drift
    // after the app is restarted (planSkills state would otherwise be null).
    // Also persist completedSessions so the green outline survives reloads.
    const toSave = {
      ...(planSkills ? { ...plan, _planSkills: planSkills } : plan),
      _completedSessions: [...completedSessions],
    };
    AsyncStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(toSave)).catch(() => {});
  }, [plan, planSkills, completedSessions]);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = {
        ...skills,  // includes ball_control and weak_foot_ability from SkillContext
        preferred_training_frequency: userPrefs.trainingFrequency,
      };
      const data = await fetchTrainingPlan(payload);
      setPlan(data);
      setPlanSkills({ ...skills });
      setActiveSession(0);
      setCompletedSessions(new Set()); // reset completions for the new plan
    } catch (e) {
      const isNetwork = e.name === "AbortError" || String(e).includes("Network request failed");
      setError(
        isNetwork
          ? "Cannot reach the server. Make sure your backend is running and API_BASE in api.js matches your current network IP."
          : e.message || String(e)
      );
    } finally {
      setLoading(false);
    }
  };

  // helper that picks weakest skill when no plan available
  const computeDefault = () => {
    const entries = Object.entries(skills);
    let [targetSkill] = entries[0] || ["shooting"];
    let minVal = skills[targetSkill];
    entries.forEach(([k, v]) => {
      if (v < minVal) {
        targetSkill = k;
        minVal = v;
      }
    });
    return {
      name: targetSkill.charAt(0).toUpperCase() + targetSkill.slice(1),
      sub: DEFAULT_FOCUS_SUB[targetSkill] || "",
      drills: DEFAULT_DRILLS[targetSkill] || [],
    };
  };

  const defaultState = computeDefault();

  // Get drills for the currently selected session from the weekly plan.
  // Falls back to defaultState drills when no plan exists.
  const weeklyPlan = plan?.weeklyPlan ?? [];
  const currentSessionDrills = weeklyPlan[activeSession]
    ? Object.values(weeklyPlan[activeSession]).flat()
    : [];
  const drills = plan ? currentSessionDrills : defaultState.drills;

  const focusName = plan ? plan.focus : defaultState.name;
  const focusSub  = plan ? plan.subtext : defaultState.sub;

return (
  <View style={styles.container}>
    <ScrollView showsVerticalScrollIndicator={false}>

      {loading && (
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
          style={{ marginTop: 20 }}
        />
      )}

      {error && (
        <Text style={{ color: "red", margin: 10 }}>
          Error: {error}
        </Text>
      )}

      {/* Header */}
      <Text style={styles.headerTitle}>This Week's Plan</Text>
      <Text style={styles.subHeader}>
        {sessionCount > 0
          ? `Total Sessions Completed: ${sessionCount}`
          : "No sessions completed yet"}
      </Text>

      {/* Primary Focus Card */}
      {!plan ? (
        <View style={styles.focusCard}>
          <Text style={styles.focusLabel}>PRIMARY FOCUS</Text>
          <Text style={styles.focusPrompt}>
            Generate your training plan to see what we're going to work on next.
          </Text>
        </View>
      ) : (
        <View style={styles.focusCard}>
          <Text style={styles.focusLabel}>PRIMARY FOCUS</Text>
          <Text style={styles.focusTitle}>{focusName}</Text>
          <Text style={styles.focusSub}>{focusSub}</Text>
          <Text style={styles.focusReason}>
            {plan?.insights?.[0] || "Improve this area to unlock performance."}
          </Text>
        </View>
      )}
      {/* Button Row - Generate and Start Training */}
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.generateButtonInline}
          onPress={handleGenerate}
          disabled={loading}
        >
          <Text style={styles.generateButtonText}>
            Generate Plan
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.startButtonInline, !plan && styles.startButtonDisabled]}
          onPress={() => {
            if (plan) {
              // Pass the plan with the selected session's drills as nextSession.
              const sessionPlan = {
                ...plan,
                nextSession: weeklyPlan[activeSession] ?? plan.nextSession,
              };
              navigation.navigate("LogTraining", {
                plan: sessionPlan,
                sessionIndex: activeSession,
              });
            } else {
              Alert.alert("No Plan", "Please generate a training plan first.");
            }
          }}
          disabled={!plan}
        >
          <Text style={styles.startButtonText}>Start Training</Text>
        </TouchableOpacity>
      </View>
      {/* Weekly Session Tabs — shown only when a plan exists */}
      {plan && weeklyPlan.length > 1 && (
        <View style={styles.sessionTabsRow}>
          {weeklyPlan.map((_, idx) => {
            const isDone = completedSessions.has(idx);
            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.sessionTab,
                  activeSession === idx && styles.sessionTabActive,
                  isDone && styles.sessionTabDone,
                ]}
                onPress={() => setActiveSession(idx)}
              >
                <Text
                  style={[
                    styles.sessionTabText,
                    activeSession === idx && styles.sessionTabTextActive,
                  ]}
                >
                  {isDone ? `S${idx + 1} ✓` : `S${idx + 1}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <Text style={styles.sectionTitle}>
        {plan
          ? `Session ${activeSession + 1} Drills`
          : "Today's Drills"}
      </Text>
      {!plan ? (
        <View style={styles.quoteCard}>
          <Text style={styles.quoteText}>
            "When you feel like giving up, remember why you started"
          </Text>
        </View>
      ) : (
        drills.map((d, idx) => (
          <View key={idx} style={styles.drillCard}>
            <Text style={styles.drillTitle}>{d.name || d}</Text>
            {d.difficulty && (
              <Text style={styles.drillMeta}>
                {d.difficulty.charAt(0).toUpperCase() + d.difficulty.slice(1)} difficulty
                {d.skill ? ` · ${skillLabel(d.skill)}` : ''}
              </Text>
            )}
          </View>
        ))
      )}

      {/* Skill Status */}
      <Text style={styles.sectionTitle}>Skill Status</Text>

      <View style={styles.skillStatusCard}>
        {Object.entries(skills).map(([skill, val]) => (
          <View key={skill} style={styles.skillRow}>
            <Text style={styles.skillText}>{skillLabel(skill)}</Text>
            <Text style={styles.skillValue}>{statusText(val)}</Text>
          </View>
        ))}
      </View>

      {/* Model Confidence — only show after plan is generated */}
      {plan && plan.confidence_scores && (
        <>
          <Text style={styles.sectionTitle}>Model Confidence</Text>
          <View style={styles.confidenceCard}>
            <Text style={styles.confidenceSubtext}>
              How strongly the AI predicts each skill as your primary weakness
            </Text>
            {Object.entries(plan.confidence_scores).map(([skill, score]) => (
              <View key={skill} style={styles.confidenceRow}>
                <Text style={styles.confidenceLabel}>
                  {skill.charAt(0).toUpperCase() + skill.slice(1)}
                </Text>
                <View style={styles.confidenceBarTrack}>
                  <View
                    style={[
                      styles.confidenceBarFill,
                      { width: `${Math.round(score * 100)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.confidencePct}>
                  {Math.round(score * 100)}%
                </Text>
              </View>
            ))}
          </View>
        </>
      )}

      {/* AI Insight */}
      <View style={styles.aiInsight}>
        <Text style={styles.aiText}>
          {plan?.confidence || "Complete sessions consistently to improve."}
        </Text>
      </View>

    </ScrollView>
  </View>
);
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
    paddingTop: 20
  },

  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.text,
    marginBottom: 4,
  },
  subHeader: {
    fontSize: 14,
    color: COLORS.muted,
    marginBottom: 16,
  },

  focusCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  focusLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#EAEAEA",
    marginBottom: 6
  },
  focusTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#FFFFFF"
  },
  focusSub: {
    fontSize: 16,
    color: "#F1F1F1",
    marginTop: 4
  },
  focusReason: {
    fontSize: 14,
    color: "#F1F1F1",
    marginTop: 10
  },
  focusPrompt: {
    fontSize: 16,
    color: "#F1F1F1",
    marginTop: 10,
    fontStyle: "italic"
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.text,
    marginTop: 24,
    marginBottom: 12,
  },

  drillCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
  },
  drillTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.text
  },
  drillMeta: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 4
  },

  quoteCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 20,
    marginBottom: 10,
    alignItems: "center"
  },
  quoteText: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.primary,
    textAlign: "center",
    fontStyle: "italic"
  },

  sessionTabsRow: {
    flexDirection: "row",
    marginBottom: 14,
    gap: 8,
  },
  sessionTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border ?? "#2A2A2A",
  },
  sessionTabActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  sessionTabDone: {
    borderColor: "#4CAF50",
    borderWidth: 1.5,
  },
  sessionTabText: {
    color: COLORS.muted ?? "#AAAAAA",
    fontWeight: "600",
    fontSize: 13,
  },
  sessionTabTextActive: {
    color: "#FFFFFF",
  },

  skillStatusCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 4,
  },
  skillRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
  },
  skillText: {
    fontSize: 15,
    color: COLORS.text
  },
  skillValue: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: "600"
  },

  confidenceCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 4,
  },
  confidenceSubtext: {
    fontSize: 12,
    color: COLORS.muted,
    marginBottom: 14,
    fontStyle: "italic",
  },
  confidenceRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  confidenceLabel: {
    width: 75,
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "600",
  },
  confidenceBarTrack: {
    flex: 1,
    height: 7,
    backgroundColor: "#2A2A2A",
    borderRadius: 4,
    overflow: "hidden",
    marginHorizontal: 8,
  },
  confidenceBarFill: {
    height: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  confidencePct: {
    width: 35,
    fontSize: 12,
    color: COLORS.muted,
    textAlign: "right",
  },

  aiInsight: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  aiText: {
    fontSize: 14,
    color: COLORS.muted,
    lineHeight: 20,
  },

  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  generateButtonInline: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginRight: 8
  },
  generateButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  startButtonInline: {
    flex: 1,
    backgroundColor: COLORS.card,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginLeft: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  startButtonDisabled: {
    opacity: 0.4,
  },
  startButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700"
  }
});

