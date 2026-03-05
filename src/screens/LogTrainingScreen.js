import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { COLORS } from "../theme/colors";
import { useSkills } from "../context/SkillContext";
import { API_BASE } from "../lib/api";

export default function LogTrainingScreen({ navigation, route }) {
  const { plan } = route.params || {};
  const { skills, setSkills } = useSkills();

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

  // Flatten drills from plan.nextSession, keeping skill
  const drills = [];
  Object.keys(plan.nextSession || {}).forEach(skill => {
    plan.nextSession[skill].forEach(name => {
      drills.push({ name, skill });
    });
  });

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

  // Map skill types to their input fields
  const getFieldsForSkill = (skill) => {
    const fieldMap = {
      shooting: ["shotsTaken", "shotsOnTarget"],
      passing: ["passesAttempted", "passesCompleted"],
      dribbling: ["timeSeconds"],
      pace: ["timeSeconds"],
      stamina: ["timeSeconds"],
    };
    return fieldMap[skill] || [];
  };

  // Initialize results with only relevant fields
  const initializeResults = () => {
    return drills.map((drill) => {
      const fields = getFieldsForSkill(drill.skill);
      const result = {
        shotsTaken: "",
        shotsOnTarget: "",
        passesAttempted: "",
        passesCompleted: "",
        timeSeconds: "",
      };
      return result;
    });
  };

  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState(initializeResults());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const currentDrill = drills[currentIndex];
  const currentResult = results[currentIndex];
  const visibleFields = getFieldsForSkill(currentDrill.skill);

  const updateResult = (key, value) => {
    // Only allow non-negative integers
    if (value === "") {
      const newResults = [...results];
      newResults[currentIndex][key] = value;
      setResults(newResults);
      return;
    }
    
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue >= 0 && Number.isInteger(numValue)) {
      const newResults = [...results];
      newResults[currentIndex][key] = value;
      setResults(newResults);
    }
  };

  const validateCurrentDrill = () => {
    const result = currentResult;
    const skill = currentDrill.skill;

    // Check if all visible fields are filled
    for (const field of visibleFields) {
      if (!result[field] || result[field].trim() === "") {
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

  const handleFinish = async () => {
    setLoading(true);
    setError(null);

    try {
      const drill_results = [];
      drills.forEach((drill, index) => {
        const result = results[index];
        const skill = drill.skill;

        if (result.shotsTaken && result.shotsOnTarget) {
          drill_results.push({
            skill,
            metric: "accuracy",
            actual: parseInt(result.shotsOnTarget) || 0,
            target: parseInt(result.shotsTaken) || 1,
          });
        }
        if (result.passesAttempted && result.passesCompleted) {
          drill_results.push({
            skill,
            metric: "accuracy",
            actual: parseInt(result.passesCompleted) || 0,
            target: parseInt(result.passesAttempted) || 1,
          });
        }
        if (result.timeSeconds) {
          drill_results.push({
            skill,
            metric: "time",
            actual: parseInt(result.timeSeconds) || 0,
            target: 60, // Assume 60 seconds target
          });
        }
      });

      const payload = {
        user_skills: Object.fromEntries(
          Object.entries(skills).map(([k, v]) => [k, Math.round(v)])
        ),
        drill_results,
      };

      const res = await fetch(`${API_BASE}/log-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`API error ${res.status}: ${text}`);
      }

      const data = await res.json();
      // data.updated_attributes is the updated skills
      setSkills(data.updated_attributes);
      Alert.alert("Success", "Training session logged successfully!");
      navigation.goBack(); // Navigate back to Dashboard
    } catch (e) {
      console.log("Log session error", e);
      setError(e.message || String(e));
      Alert.alert("Error", "Failed to log session. Please try again.");
    } finally {
      setLoading(false);
    }
  };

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

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{currentDrill.name}</Text>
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
      {visibleFields.includes("timeSeconds") && (
        <InputField
          label="Time (seconds)"
          value={currentResult.timeSeconds}
          onChangeText={(text) => updateResult("timeSeconds", text)}
          placeholder="Optional"
        />
      )}

      {error && (
        <Text style={styles.errorText}>Error: {error}</Text>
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
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.muted,
    marginBottom: 20,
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
    marginTop: "auto",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
});

