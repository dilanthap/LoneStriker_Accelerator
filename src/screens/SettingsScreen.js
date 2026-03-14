import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  TextInput,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS } from "../theme/colors";
import { supabase } from "../lib/supabase";
import { deleteAccount } from "../lib/api";

// skill attribute storage context
import { useSkills } from "../context/SkillContext";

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

export default function SettingsScreen() {
  const [userEmail, setUserEmail] = useState(null);

  // Player profile state
  const [name, setName] = useState("");
  const [age, setAge] = useState("");

  const PROFILE_KEY = "user_profile";

  // skill attributes come from context which persists them
  const { skills, setSkill } = useSkills();

  const PREFS_KEY = "user_preferences";
  const [trainingFrequency, setTrainingFrequency] = useState(3);

  useEffect(() => {
    const fetchUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.email) {
        setUserEmail(data.user.email);
      }
    };
    fetchUser();

    // Load saved profile data
    const loadProfile = async () => {
      try {
        const savedProfile = await AsyncStorage.getItem(PROFILE_KEY);
        if (savedProfile) {
          const parsed = JSON.parse(savedProfile);
          if (parsed.name) setName(parsed.name);
          if (parsed.age) setAge(parsed.age);
        }

        // Load saved training preferences
        const savedPrefs = await AsyncStorage.getItem(PREFS_KEY);
        if (savedPrefs) {
          const prefs = JSON.parse(savedPrefs);
          if (prefs.trainingFrequency) setTrainingFrequency(prefs.trainingFrequency);
        }
      } catch (err) {
        console.log("Failed to load profile", err);
      }
    };
    loadProfile();
  }, []);

  // helper used when user adjusts one of the five skill numbers
  const handleSkillChange = (attr, val) => {
    setSkill(attr, val);
  };

  const handleSaveProfile = async () => {
    // Validate age if the user has entered something
    if (age.trim() !== "") {
      const parsedAge = parseInt(age.trim(), 10);
      if (isNaN(parsedAge) || parsedAge < 10 || parsedAge > 60) {
        Alert.alert(
          "Invalid Age",
          "Please enter a valid age between 10 and 60."
        );
        return;
      }
    }

    try {
      const profileData = { name: name.trim(), age: age.trim() };
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profileData));
      await AsyncStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ trainingFrequency })
      );
      Alert.alert("Saved", "Player profile updated successfully.");
    } catch (err) {
      console.log("Failed to save profile", err);
      Alert.alert("Error", "Failed to save profile. Please try again.");
    }
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      Alert.alert("Error", "Failed to logout.");
      return;
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This will permanently delete your account and all training data. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Account",
          style: "destructive",
          onPress: () => {
            // Second confirmation
            Alert.alert(
              "Are you absolutely sure?",
              "All your sessions, progress, and profile data will be gone forever.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Yes, Delete Everything",
                  style: "destructive",
                  onPress: async () => {
                    try {
                      const { data: userData } = await supabase.auth.getUser();
                      const uid = userData?.user?.id;
                      if (uid) await deleteAccount(uid);
                      // Clear all local data
                      await AsyncStorage.multiRemove([
                        "user_skills",
                        "user_preferences",
                        "user_profile",
                        "last_training_plan",
                      ]);
                      await supabase.auth.signOut();
                    } catch (e) {
                      Alert.alert("Error", "Failed to delete account. Please try again.");
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Player Settings</Text>

      {userEmail && (
        <Text style={styles.info}>Logged in as: {userEmail}</Text>
      )}

      {/* PLAYER PROFILE */}
      <Text style={styles.sectionTitle}>Player Profile</Text>

      <Text style={styles.label}>Name</Text>
      <TextInput
        style={styles.textInput}
        value={name}
        onChangeText={setName}
        placeholder="Enter your name"
        placeholderTextColor="#999"
      />

      <Text style={styles.label}>Age</Text>
      <TextInput
        style={styles.textInput}
        value={age}
        onChangeText={setAge}
        placeholder="Enter your age"
        placeholderTextColor="#999"
        keyboardType="numeric"
      />

      {/* Skill Overview — visual read-only summary above the counters */}
      <Text style={styles.sectionTitle}>Skill Overview</Text>
      <View style={styles.skillOverviewCard}>
        {Object.entries(skills).map(([skill, value]) => {
          const barColor = value >= 7 ? "#4CAF50" : value >= 5 ? "#FFC107" : "#FF5252";
          return (
            <View key={skill} style={styles.skillOverviewRow}>
              <Text style={styles.skillOverviewLabel}>
                {skillLabel(skill)}
              </Text>
              <View style={styles.skillOverviewTrack}>
                <View
                  style={[
                    styles.skillOverviewFill,
                    {
                      width: `${(value / 10) * 100}%`,
                      backgroundColor: barColor,
                    },
                  ]}
                />
              </View>
              <Text style={styles.skillOverviewValue}>{value}/10</Text>
            </View>
          );
        })}
      </View>

      {/* TRAINING PREFERENCES */}
      <Text style={styles.sectionTitle}>Training Preferences</Text>
      <View style={styles.prefCard}>
        <Text style={styles.prefInfoText}>
          Training Frequency sets how many sessions are generated in your weekly plan.
        </Text>
        <View style={styles.prefDivider} />
        <View style={styles.counterRow}>
          <Text style={styles.label}>Sessions / Week</Text>
          <View style={styles.counterControls}>
            <TouchableOpacity
              style={styles.counterBtn}
              onPress={() => setTrainingFrequency(Math.max(1, trainingFrequency - 1))}
            >
              <Text style={styles.counterText}>–</Text>
            </TouchableOpacity>
            <Text style={styles.counterValue}>{trainingFrequency}</Text>
            <TouchableOpacity
              style={styles.counterBtn}
              onPress={() => setTrainingFrequency(Math.min(5, trainingFrequency + 1))}
            >
              <Text style={styles.counterText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* SKILL ATTRIBUTES */}
      <Text style={styles.sectionTitle}>Skill Attributes</Text>

      <View style={styles.skillAttributesCard}>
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
        <NumberCounter
          label="Ball Control"
          value={skills.ball_control}
          onChange={(v) => handleSkillChange("ball_control", v)}
        />
        <NumberCounter
          label="Weak Foot"
          value={skills.weak_foot_ability}
          onChange={(v) => handleSkillChange("weak_foot_ability", v)}
        />
      </View>

      <TouchableOpacity style={styles.saveButton} onPress={handleSaveProfile}>
        <Text style={styles.saveText}>Save Profile</Text>
      </TouchableOpacity>

      {/* LOGOUT */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>

      {/* DANGER ZONE */}
      <View style={styles.dangerZone}>
        <Text style={styles.dangerTitle}>Danger Zone</Text>
        <Text style={styles.dangerSubtext}>
          Permanently delete your account and all training history. This action cannot be undone.
        </Text>
        <TouchableOpacity style={styles.deleteAccountBtn} onPress={handleDeleteAccount}>
          <Text style={styles.deleteAccountText}>Delete Account</Text>
        </TouchableOpacity>
      </View>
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

/* ---------- STYLES ---------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 20,
  },
  title: {
    fontSize: 24,
    color: COLORS.text,
    fontWeight: "bold",
    marginBottom: 4,
  },
  info: {
    color: COLORS.muted,
    fontSize: 13,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.text,
    marginTop: 24,
    marginBottom: 12,
  },
  label: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "500",
  },

  /* counters used for skill attribute inputs */
  counterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
  },
  counterControls: {
    flexDirection: "row",
    alignItems: "center",
  },
  counterBtn: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  counterText: {
    fontSize: 20,
    color: COLORS.primary,
  },
  counterValue: {
    marginHorizontal: 12,
    fontSize: 18,
    color: COLORS.text,
    fontWeight: "600",
  },

  skillOverviewCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 4,
  },
  skillOverviewRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  skillOverviewLabel: {
    width: 85,
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "500",
  },
  skillOverviewTrack: {
    flex: 1,
    height: 7,
    backgroundColor: "#2A2A2A",
    borderRadius: 4,
    overflow: "hidden",
    marginHorizontal: 8,
  },
  skillOverviewFill: {
    height: "100%",
    borderRadius: 4,
  },
  skillOverviewValue: {
    width: 38,
    fontSize: 12,
    color: COLORS.muted,
    textAlign: "right",
    fontWeight: "600",
  },

  prefCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 4,
  },
  prefInfoText: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  prefDivider: {
    height: 1,
    backgroundColor: "#2A2A2A",
    marginVertical: 12,
  },

  skillAttributesCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 6,
    marginBottom: 4,
  },

  saveButton: {
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 12,
    marginTop: 24,
  },
  saveText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "600",
    fontSize: 16,
  },
  logoutButton: {
    backgroundColor: "#EF4444",
    padding: 14,
    borderRadius: 12,
    marginTop: 14,
  },
  logoutText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "600",
    fontSize: 16,
  },
  dangerZone: {
    borderWidth: 1,
    borderColor: "#7F1D1D",
    borderRadius: 14,
    padding: 16,
    marginTop: 28,
    marginBottom: 40,
    backgroundColor: "#1A0A0A",
  },
  dangerTitle: {
    color: "#EF4444",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  dangerSubtext: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  deleteAccountBtn: {
    borderWidth: 1,
    borderColor: "#EF4444",
    borderRadius: 10,
    padding: 12,
    alignItems: "center",
  },
  deleteAccountText: {
    color: "#EF4444",
    fontWeight: "700",
    fontSize: 14,
  },
  textInput: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    color: COLORS.text,
    marginBottom: 12,
    fontSize: 15,
  },
});






