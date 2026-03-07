import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { COLORS } from "../theme/colors";
import { useSkills } from "../context/SkillContext";
import { supabase } from "../lib/supabase";

export default function ProfileScreen({ navigation }) {
  const { skills } = useSkills();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserEmail = async () => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        setEmail(userData?.user?.email || "Not signed in");
      } catch (err) {
        console.log("Failed to fetch user email", err);
        setEmail("Unable to load email");
      } finally {
        setLoading(false);
      }
    };

    fetchUserEmail();
  }, []);

  // Calculate weakest skill
  const getWeakestSkill = () => {
    let weakestSkill = "shooting";
    let minValue = skills["shooting"] || 10;
    
    Object.entries(skills).forEach(([skill, value]) => {
      if (value < minValue) {
        weakestSkill = skill;
        minValue = value;
      }
    });
    
    return { skill: weakestSkill, value: minValue };
  };

  const weakestData = getWeakestSkill();
  const SKILL_DISPLAY = {
    shooting: "Shooting",
    passing: "Passing",
    dribbling: "Dribbling",
    pace: "Pace",
    stamina: "Stamina",
  };

  const getSkillColor = (value) => {
    if (value >= 7) return "#4CAF50"; // Green
    if (value >= 5) return "#FFC107"; // Amber
    return "#FF5252"; // Red
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <Text style={styles.title}>Athlete Profile</Text>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} />
      ) : (
        <>
          {/* Email Section */}
          <View style={styles.emailCard}>
            <Text style={styles.emailLabel}>Email</Text>
            <Text style={styles.emailText}>{email}</Text>
          </View>

          {/* Skills Section */}
          <Text style={styles.sectionTitle}>Your Skills</Text>
          {Object.entries(skills).map(([skill, value]) => (
            <View key={skill} style={styles.skillCard}>
              <View style={styles.skillHeader}>
                <Text style={styles.skillLabel}>
                  {SKILL_DISPLAY[skill] || skill.charAt(0).toUpperCase() + skill.slice(1)}
                </Text>
                <Text style={styles.skillRating}>{value}/10</Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressBar,
                    {
                      width: `${(value / 10) * 100}%`,
                      backgroundColor: getSkillColor(value),
                    },
                  ]}
                />
              </View>
              <Text style={styles.skillStatus}>
                {value >= 7 ? "Strong" : value >= 5 ? "Improving" : "Needs Work"}
              </Text>
            </View>
          ))}

          {/* Weakest Skill Highlight */}
          <View style={styles.weakestCard}>
            <Text style={styles.weakestTitle}>⚠️ Primary Focus Area</Text>
            <Text style={styles.weakestSkill}>
              {SKILL_DISPLAY[weakestData.skill]}
            </Text>
            <Text style={styles.weakestText}>
              Your {SKILL_DISPLAY[weakestData.skill].toLowerCase()} is currently your weakest skill.
              Consider focusing training sessions on this area to unlock overall performance.
            </Text>
          </View>

          {/* Edit Profile Button */}
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate("Settings")}
          >
            <Text style={styles.editButtonText}>Edit Skills in Settings</Text>
          </TouchableOpacity>

          {/* Spacer */}
          <View style={styles.spacer} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: COLORS.text,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.primary,
    marginTop: 20,
    marginBottom: 12,
  },
  emailCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  emailLabel: {
    fontSize: 12,
    color: COLORS.mutedText,
    marginBottom: 6,
  },
  emailText: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: "500",
  },
  skillCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  skillHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  skillLabel: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: "600",
  },
  skillRating: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  progressTrack: {
    height: 8,
    backgroundColor: "#e0e0e0",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressBar: {
    height: "100%",
    borderRadius: 4,
  },
  skillStatus: {
    fontSize: 11,
    color: COLORS.mutedText,
    fontStyle: "italic",
  },
  weakestCard: {
    backgroundColor: "#FFE0B2",
    borderLeftWidth: 4,
    borderLeftColor: "#FF9800",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    marginBottom: 20,
  },
  weakestTitle: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#E65100",
    marginBottom: 8,
  },
  weakestSkill: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#E65100",
    marginBottom: 8,
  },
  weakestText: {
    fontSize: 13,
    color: "#E65100",
  },
  editButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 20,
  },
  editButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  spacer: {
    height: 20,
  },
});
