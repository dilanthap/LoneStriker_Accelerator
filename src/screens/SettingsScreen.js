import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from "react-native";
import { COLORS } from "../theme/colors";
import { supabase } from "../lib/supabase";

// skill attribute storage context
import { useSkills } from "../context/SkillContext";

export default function SettingsScreen() {
  const [userEmail, setUserEmail] = useState(null);

  // Player profile state
  const [age, setAge] = useState(18);
  const [dominantFoot, setDominantFoot] = useState("right");
  const [position, setPosition] = useState("ST");

  const [environment, setEnvironment] = useState("backyard");
  const [spaceSize, setSpaceSize] = useState("small");

  const [skillGoals, setSkillGoals] = useState({
    finishing: true,
    ballMastery: false,
    playmaking: false,
  });

  // skill attributes come from context which persists them
  const { skills, setSkill } = useSkills();

  useEffect(() => {
    const fetchUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.email) {
        setUserEmail(data.user.email);
      }
    };
    fetchUser();
  }, []);

  const toggleGoal = (key) => {
    setSkillGoals((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // helper used when user adjusts one of the five skill numbers
  const handleSkillChange = (attr, val) => {
    setSkill(attr, val);
  };

  const handleSaveProfile = () => {
    const selectedGoals = Object.values(skillGoals).some(Boolean);
    if (!selectedGoals) {
      Alert.alert(
        "Profile incomplete",
        "Select at least one skill goal so we can personalise training."
      );
      return;
    }

    Alert.alert("Saved", "Player profile updated successfully.");
    // Later: save to Supabase
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      Alert.alert("Error", "Failed to logout.");
      return;
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Player Settings</Text>

      {userEmail && (
        <Text style={styles.info}>Logged in as: {userEmail}</Text>
      )}

      {/* PLAYER PROFILE */}
      <Text style={styles.sectionTitle}>Player Profile</Text>

      <Text style={styles.label}>Age</Text>
      <View style={styles.row}>
        {[14, 18, 25].map((value) => (
          <OptionButton
            key={value}
            label={value.toString()}
            selected={age === value}
            onPress={() => setAge(value)}
          />
        ))}
      </View>

      <Text style={styles.label}>Dominant Foot</Text>
      <View style={styles.row}>
        {["left", "right", "both"].map((foot) => (
          <OptionButton
            key={foot}
            label={foot}
            selected={dominantFoot === foot}
            onPress={() => setDominantFoot(foot)}
          />
        ))}
      </View>

      <Text style={styles.label}>Position</Text>
      <View style={styles.row}>
        {["ST", "CF", "WINGER"].map((pos) => (
          <OptionButton
            key={pos}
            label={pos}
            selected={position === pos}
            onPress={() => setPosition(pos)}
          />
        ))}
      </View>

      {/* TRAINING ENVIRONMENT */}
      {/* SKILL ATTRIBUTES */}
      <Text style={styles.sectionTitle}>Skill Attributes</Text>

      <NumberCounter
        label="Shooting"
        value={skills.shooting}
        onChange={(v) => handleSkillChange("shooting", v)}
      />
      <NumberCounter
        label="Passing"
        value={skills.passing}
        onChange={(v) => handleSkillChange("passing", v)}
      />
      <NumberCounter
        label="Dribbling"
        value={skills.dribbling}
        onChange={(v) => handleSkillChange("dribbling", v)}
      />
      <NumberCounter
        label="Pace"
        value={skills.pace}
        onChange={(v) => handleSkillChange("pace", v)}
      />
      <NumberCounter
        label="Stamina"
        value={skills.stamina}
        onChange={(v) => handleSkillChange("stamina", v)}
      />

      <Text style={styles.sectionTitle}>Training Environment</Text>

      <Text style={styles.label}>Environment</Text>
      <View style={styles.row}>
        {["backyard", "garage", "field"].map((env) => (
          <OptionButton
            key={env}
            label={env}
            selected={environment === env}
            onPress={() => setEnvironment(env)}
          />
        ))}
      </View>

      <Text style={styles.label}>Space Size</Text>
      <View style={styles.row}>
        {["small", "medium", "large"].map((size) => (
          <OptionButton
            key={size}
            label={size}
            selected={spaceSize === size}
            onPress={() => setSpaceSize(size)}
          />
        ))}
      </View>

      {/* SKILL GOALS */}
      <Text style={styles.sectionTitle}>Skill Goals</Text>

      <Checkbox
        label="Match Finishing"
        checked={skillGoals.finishing}
        onPress={() => toggleGoal("finishing")}
      />
      <Checkbox
        label="Ball Mastery"
        checked={skillGoals.ballMastery}
        onPress={() => toggleGoal("ballMastery")}
      />
      <Checkbox
        label="Playmaking"
        checked={skillGoals.playmaking}
        onPress={() => toggleGoal("playmaking")}
      />

      <TouchableOpacity style={styles.saveButton} onPress={handleSaveProfile}>
        <Text style={styles.saveText}>Save Profile</Text>
      </TouchableOpacity>

      {/* LOGOUT */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

/* ---------- REUSABLE COMPONENTS ---------- */

function NumberCounter({ label, value, onChange }) {
  return (
    <View style={styles.counterRow}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.counterControls}>
        <TouchableOpacity
          style={styles.counterBtn}
          onPress={() => onChange(Math.max(1, value - 1))}
        >
          <Text style={styles.counterText}>–</Text>
        </TouchableOpacity>
        <Text style={styles.counterValue}>{value}</Text>
        <TouchableOpacity
          style={styles.counterBtn}
          onPress={() => onChange(Math.min(10, value + 1))}
        >
          <Text style={styles.counterText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function OptionButton({ label, selected, onPress }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.option,
        selected && styles.optionSelected,
      ]}
    >
      <Text
        style={[
          styles.optionText,
          selected && styles.optionTextSelected,
        ]}
      >
        {label.toUpperCase()}
      </Text>
    </TouchableOpacity>
  );
}

function Checkbox({ label, checked, onPress }) {
  return (
    <TouchableOpacity style={styles.checkboxRow} onPress={onPress}>
      <View style={[styles.checkbox, checked && styles.checkboxChecked]} />
      <Text style={styles.checkboxLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ---------- STYLES ---------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 20,
  },
  title: {
    fontSize: 26,
    color: COLORS.text,
    textAlign: "center",
    marginBottom: 10,
  },
  info: {
    textAlign: "center",
    color: COLORS.textSecondary,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    color: COLORS.text,
    marginTop: 25,
    marginBottom: 10,
  },
  label: {
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 10,
  },
  option: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
    marginBottom: 8,
  },
  optionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  optionText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  optionTextSelected: {
    color: "#fff",
    fontWeight: "600",
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 10,
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
  },
  checkboxLabel: {
    color: COLORS.text,
  },

  /* counters used for skill attribute inputs */
  counterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  counterControls: {
    flexDirection: "row",
    alignItems: "center",
  },
  counterBtn: {
    backgroundColor: COLORS.card,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  counterText: {
    fontSize: 20,
    color: COLORS.primary,
  },
  counterValue: {
    marginHorizontal: 12,
    fontSize: 18,
    color: COLORS.text,
  },

  saveButton: {
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 8,
    marginTop: 20,
  },
  saveText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "600",
  },
  logoutButton: {
    backgroundColor: "#EF4444",
    padding: 14,
    borderRadius: 8,
    marginTop: 30,
  },
  logoutText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "600",
  },
});






