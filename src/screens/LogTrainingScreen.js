import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  DeviceEventEmitter,
} from "react-native";
import { COLORS } from "../theme/colors";
import { useSkills } from "../context/SkillContext";
import { logSession } from "../lib/api";
import { supabase } from "../lib/supabase";

// timers are defined at top level so they aren't recreated on every render
const Timer = ({ initial = 0, onChange, onFinish }) => {
  const [seconds, setSeconds] = useState(initial);
  const [running, setRunning] = useState(false);
  const onChangeRef = React.useRef(onChange);

  // keep ref updated with latest callback
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // sync local seconds when initial changes (e.g. when resetting a drill)
  useEffect(() => {
    setSeconds(initial);
  }, [initial]);

  // interval management only depends on `running`
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSeconds((s) => {
        const ns = s + 1;
        if (onChangeRef.current) onChangeRef.current(ns);
        return ns;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const handlePause = () => {
    setRunning(false);
    if (onChangeRef.current) onChangeRef.current(seconds);
  };

  const handleReset = () => {
    setRunning(false);
    setSeconds(0);
    if (onChangeRef.current) onChangeRef.current(0);
  };

  return (
    <View style={styles.timerContainer}>
      <Text style={styles.timerText}>{seconds}s</Text>
      <View style={styles.timerButtons}>
        {!running ? (
          <TouchableOpacity
            onPress={() => setRunning(true)}
            style={styles.timerButton}
          >
            <Text style={styles.timerButtonText}>Start</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={handlePause}
            style={styles.timerButton}
          >
            <Text style={styles.timerButtonText}>Pause</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={handleReset}
          style={styles.timerButton}
        >
          <Text style={styles.timerButtonText}>Reset</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// InputField moved to module level so React sees a stable component identity
// across renders and TextInput focus is preserved between keystrokes.
const InputField = ({ label, value, onChangeText, placeholder }) => (
  <View style={styles.inputRow}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      keyboardType="numeric"
      placeholderTextColor={COLORS.muted}
    />
  </View>
);

export default function LogTrainingScreen({ navigation, route }) {
  const { plan } = route.params || {};
  const { skills, setSkills } = useSkills();

  // ALL hooks must come before any conditional return
  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const submittedRef = React.useRef(false);   // double-submit guard (fix 5c)

  // Map skill types to their input fields
  const getFieldsForSkill = (skill) => {
    const fieldMap = {
      shooting: ["shotsTaken", "shotsOnTarget"],
      passing: ["passesAttempted", "passesCompleted"],
      dribbling: ["timeSeconds"],
      pace: ["timeSeconds"],
      stamina: ["timeSeconds"],
      ball_control: ["repTarget", "repAchieved"],
    };
    return fieldMap[skill] || [];
  };

  // Derive drills from plan — safe even if plan is null/undefined
  const drills = [];
  if (plan?.nextSession) {
    Object.keys(plan.nextSession).forEach((skill) => {
      plan.nextSession[skill].forEach((drill) => {
        drills.push({ ...drill, skill });
      });
    });
  }

  // Initialise results array once when drills are known
  // useEffect keeps results in sync if drills ever changes length
  useEffect(() => {
    if (drills.length > 0 && results.length === 0) {
      setResults(
        drills.map(() => ({
          shotsTaken: "",
          shotsOnTarget: "",
          weakShotsTaken: "",
          weakShotsOnTarget: "",
          passesAttempted: "",
          passesCompleted: "",
          weakPassesAttempted: "",
          weakPassesCompleted: "",
          timeSeconds: "",
          repTarget: "",
          repAchieved: "",
        }))
      );
    }
  }, [drills.length]);

  // Now safe to do conditional returns — all hooks are already called above
  if (!plan) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>No training plan available. Please generate a plan first.</Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (drills.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>No drills in the plan.</Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Guard against results not yet initialised
  if (results.length === 0) return null;

  const currentDrill = drills[currentIndex];
  const currentResult = results[currentIndex];
  const visibleFields = getFieldsForSkill(currentDrill.skill);

  const updateResult = (key, value) => {
    // Only allow non-negative whole numbers
    if (value === "" || value === null || value === undefined) {
      const newResults = [...results];
      if (newResults[currentIndex][key] === value) return; // nothing to do
      newResults[currentIndex][key] = value;
      setResults(newResults);
      return;
    }

    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue >= 0 && Number.isInteger(numValue)) {
      const newResults = [...results];
      const strVal = numValue.toString();
      if (newResults[currentIndex][key] === strVal) return; // avoid useless setState
      newResults[currentIndex][key] = strVal;
      setResults(newResults);
    }
  };

  const validateCurrentDrill = () => {
    const result = currentResult;
    const skill = currentDrill.skill;

    // Check if all visible fields are filled (allow zero for time drills)
    for (const field of visibleFields) {
      if (
        result[field] === "" ||
        result[field] === null ||
        result[field] === undefined
      ) {
        setError(`Please fill in all fields for this drill.`);
        return false;
      }
    }

    // Validate shooting drill: shots on target <= shots taken
    if (skill === "shooting") {
      const shotsTaken = parseInt(result.shotsTaken, 10);
      const shotsOnTarget = parseInt(result.shotsOnTarget, 10);
      if (shotsOnTarget > shotsTaken) {
        setError("Shots on target cannot be greater than shots taken.");
        return false;
      }
    }

    // Validate passing drill: passes completed <= passes attempted
    if (skill === "passing") {
      const passesAttempted = parseInt(result.passesAttempted, 10);
      const passesCompleted = parseInt(result.passesCompleted, 10);
      if (passesCompleted > passesAttempted) {
        setError("Passes completed cannot be greater than passes attempted.");
        return false;
      }
    }

    if (skill === "ball_control") {
      const repTarget = parseInt(result.repTarget, 10);
      const repAchieved = parseInt(result.repAchieved, 10);
      if (!isNaN(repTarget) && !isNaN(repAchieved) && repAchieved > repTarget) {
        setError("Juggles achieved cannot be greater than target juggles.");
        return false;
      }
    }

    setError(null);
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentDrill()) {
      return;
    }

    if (currentIndex < drills.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      // Finish session
      handleFinish();
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleFinish = async () => {
    if (submittedRef.current) return;   // prevent double submission
    submittedRef.current = true;

    setLoading(true);
    setError(null);

    try {
      const drill_results = [];
      drills.forEach((drill, index) => {
        const result = results[index];
        const skill = drill.skill;
        const name = drill.name || null;

        // NEW — benchmark comes from the drill object
        if (result.shotsTaken && result.shotsOnTarget) {
          drill_results.push({
            skill,
            metric: "accuracy",
            actual: parseInt(result.shotsOnTarget) || 0,
            target: parseInt(result.shotsTaken) || 1,
            benchmark: drill.benchmark || 0.70,
            drill_name: name,
          });
          // Optional weak foot shooting — improve weak_foot_ability based on
          // how the weak foot compares to the strong foot this session.
          if (result.weakShotsTaken && result.weakShotsOnTarget) {
            const strongAcc =
              (parseInt(result.shotsOnTarget) || 0) /
              (parseInt(result.shotsTaken) || 1);
            drill_results.push({
              skill: "weak_foot_ability",
              metric: "accuracy",
              actual: parseInt(result.weakShotsOnTarget) || 0,
              target: parseInt(result.weakShotsTaken) || 1,
              benchmark: strongAcc || 0.70,
              drill_name: name,
            });
          }
        }
        // NEW — benchmark comes from the drill object
        if (result.passesAttempted && result.passesCompleted) {
          drill_results.push({
            skill,
            metric: "accuracy",
            actual: parseInt(result.passesCompleted) || 0,
            target: parseInt(result.passesAttempted) || 1,
            benchmark: drill.benchmark || 0.70,
            drill_name: name,
          });
          // Optional weak foot passing — same ratio approach as shooting above.
          if (result.weakPassesAttempted && result.weakPassesCompleted) {
            const strongAcc =
              (parseInt(result.passesCompleted) || 0) /
              (parseInt(result.passesAttempted) || 1);
            drill_results.push({
              skill: "weak_foot_ability",
              metric: "accuracy",
              actual: parseInt(result.weakPassesCompleted) || 0,
              target: parseInt(result.weakPassesAttempted) || 1,
              benchmark: strongAcc || 0.70,
              drill_name: name,
            });
          }
        }
        // Ball control drills — juggling reps use the accuracy metric
        if (result.repTarget && result.repAchieved) {
          drill_results.push({
            skill,
            metric: "accuracy",
            actual: parseInt(result.repAchieved) || 0,
            target: parseInt(result.repTarget) || 1,
            benchmark: drill.benchmark || 0.60,
            drill_name: name,
          });
        }
        // only add a time metric if this drill actually uses the timer
      const fields = getFieldsForSkill(skill);
      if (
        fields.includes("timeSeconds") &&
        result.timeSeconds !== "" &&
        result.timeSeconds !== null &&
        result.timeSeconds !== undefined
      ) {
        // NEW — uses per-drill target_seconds and timed_metric
        drill_results.push({
          skill,
          metric: "time",
          actual: parseInt(result.timeSeconds) || 0,
          target: drill.target_seconds || 60,
          timed_metric: drill.timed_metric || "speed",
          drill_name: name,
        });
      }
      });

      // try to include Supabase user id if available; backend defaults to "anonymous"
      const { data: userData } = await supabase.auth.getUser();
      const payload = {
        user_id: userData?.user?.id || null,
        user_skills: Object.fromEntries(
          Object.entries(skills).map(([k, v]) => [k, Math.round(v)])
        ),
        drill_results,
        focus_skill: plan?.focus?.toLowerCase() || null,
      };

      const data = await logSession(payload);
      // data.updated_attributes is the updated skills, round to whole numbers
      const rounded = {};
      Object.entries(data.updated_attributes || {}).forEach(([k, v]) => {
        rounded[k] = Math.round(v);
      });
      setSkills(rounded);
      Alert.alert("Success", "Training session logged successfully!");
      // Notify Dashboard which session index was completed so the tab
      // can be marked with a completion indicator.
      if (route.params?.sessionIndex !== undefined) {
        DeviceEventEmitter.emit("lsa:sessionCompleted", {
          sessionIndex: route.params.sessionIndex,
          updatedSkills: rounded,
        });
      }
      navigation.goBack();
    } catch (e) {
      submittedRef.current = false;  // allow the user to retry after a failed submission
      setError(e.message || String(e));
      Alert.alert("Error", "Failed to log session. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.scrollContainer}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>{currentDrill.name}</Text>
      <Text style={styles.description}>{currentDrill.description}</Text>
      <Text style={styles.instructions}>{currentDrill.instructions}</Text>
      <Text style={styles.subtitle}>Drill {currentIndex + 1} of {drills.length}</Text>

      {visibleFields.includes("shotsTaken") && (
        <InputField
          label="Shots Taken"
          value={currentResult.shotsTaken}
          onChangeText={(text) => updateResult("shotsTaken", text)}
          placeholder="Optional"
        />
      )}
      {visibleFields.includes("shotsOnTarget") && (
        <InputField
          label="Shots on Target"
          value={currentResult.shotsOnTarget}
          onChangeText={(text) => updateResult("shotsOnTarget", text)}
          placeholder="Optional"
        />
      )}
      {visibleFields.includes("shotsTaken") && (
        <>
          <Text style={styles.weakFootHeader}>Weak Foot (Optional)</Text>
          <InputField
            label="Weak Foot Shots Taken"
            value={currentResult.weakShotsTaken}
            onChangeText={(text) => updateResult("weakShotsTaken", text)}
            placeholder="Optional"
          />
          <InputField
            label="Weak Foot Shots on Target"
            value={currentResult.weakShotsOnTarget}
            onChangeText={(text) => updateResult("weakShotsOnTarget", text)}
            placeholder="Optional"
          />
        </>
      )}
      {visibleFields.includes("passesAttempted") && (
        <InputField
          label="Passes Attempted"
          value={currentResult.passesAttempted}
          onChangeText={(text) => updateResult("passesAttempted", text)}
          placeholder="Optional"
        />
      )}
      {visibleFields.includes("passesCompleted") && (
        <InputField
          label="Passes Completed"
          value={currentResult.passesCompleted}
          onChangeText={(text) => updateResult("passesCompleted", text)}
          placeholder="Optional"
        />
      )}
      {visibleFields.includes("passesAttempted") && (
        <>
          <Text style={styles.weakFootHeader}>Weak Foot (Optional)</Text>
          <InputField
            label="Weak Foot Passes Attempted"
            value={currentResult.weakPassesAttempted}
            onChangeText={(text) => updateResult("weakPassesAttempted", text)}
            placeholder="Optional"
          />
          <InputField
            label="Weak Foot Passes Completed"
            value={currentResult.weakPassesCompleted}
            onChangeText={(text) => updateResult("weakPassesCompleted", text)}
            placeholder="Optional"
          />
        </>
      )}
      {visibleFields.includes("repTarget") && (
        <InputField
          label="Target Juggles"
          value={currentResult.repTarget}
          onChangeText={(text) => updateResult("repTarget", text)}
          placeholder="e.g. 10"
        />
      )}
      {visibleFields.includes("repAchieved") && (
        <InputField
          label="Juggles Achieved"
          value={currentResult.repAchieved}
          onChangeText={(text) => updateResult("repAchieved", text)}
          placeholder="e.g. 7"
        />
      )}
      {visibleFields.includes("timeSeconds") && (
        <Timer
          key={currentIndex}
          initial={parseInt(currentResult.timeSeconds, 10) || 0}
          onChange={(val) => updateResult("timeSeconds", val)}
          onFinish={handleNext}
        />
      )}

      {error && (
        <Text style={styles.errorText}>Error: {error}</Text>
      )}

      <View style={styles.buttonRow}>
        {currentIndex > 0 && (
          <TouchableOpacity
            style={[styles.button, styles.backButton]}
            onPress={handleBack}
          >
            <Text style={styles.buttonText}>Back</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleNext}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              {currentIndex < drills.length - 1 ? "Next Drill" : "Finish Session"}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    padding: 20,
    flexGrow: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  description: {
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  instructions: {
    fontSize: 14,
    color: COLORS.muted,
    marginBottom: 16,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.muted,
    marginBottom: 20,
  },
  weakFootHeader: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 4,
  },
  inputRow: {
    marginBottom: 15,
  },
  label: {
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: COLORS.card,
  },
  errorText: {
    color: "red",
    marginBottom: 10,
  },
  button: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 16,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
  },
  backButton: {
    backgroundColor: COLORS.muted,
    flex: 1,
    marginRight: 10,
  },
  timerContainer: {
    alignItems: "center",
    marginVertical: 20,
  },
  timerText: {
    fontSize: 32,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  timerButtons: {
    flexDirection: "row",
  },
  timerButton: {
    backgroundColor: COLORS.primary,
    padding: 10,
    borderRadius: 8,
    marginHorizontal: 5,
  },
  timerButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
});

