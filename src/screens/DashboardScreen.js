import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
import { COLORS } from "../theme/colors";

export default function DashboardScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <Text style={styles.headerTitle}>Today’s Training</Text>
        <Text style={styles.subHeader}>Session 12</Text>

        {/* Primary Focus Card */}
        <View style={styles.focusCard}>
          <Text style={styles.focusLabel}>PRIMARY FOCUS</Text>
          <Text style={styles.focusTitle}>Shooting</Text>
          <Text style={styles.focusSub}>Weak Foot Finishing</Text>
          <Text style={styles.focusReason}>
            Your accuracy drops after dribbling under pressure.
          </Text>
        </View>

        {/* Today’s Drills */}
        <Text style={styles.sectionTitle}>Today’s Drills</Text>

        <View style={styles.drillCard}>
          <Text style={styles.drillTitle}>Weak Foot Wall Finishing</Text>
          <Text style={styles.drillMeta}>Shooting • 12 mins</Text>
        </View>

        <View style={styles.drillCard}>
          <Text style={styles.drillTitle}>Cone Slalom + Shot</Text>
          <Text style={styles.drillMeta}>Dribbling → Shooting • 10 mins</Text>
        </View>

        <View style={styles.drillCard}>
          <Text style={styles.drillTitle}>Passing Against Wall</Text>
          <Text style={styles.drillMeta}>Passing • 8 mins</Text>
        </View>

        {/* Skill Status */}
        <Text style={styles.sectionTitle}>Skill Status</Text>

        <View style={styles.skillRow}>
          <Text style={styles.skillText}>Shooting</Text>
          <Text style={styles.skillValue}>Weak</Text>
        </View>

        <View style={styles.skillRow}>
          <Text style={styles.skillText}>Dribbling</Text>
          <Text style={styles.skillValue}>Improving</Text>
        </View>

        <View style={styles.skillRow}>
          <Text style={styles.skillText}>Passing</Text>
          <Text style={styles.skillValue}>Stable</Text>
        </View>

        {/* AI Insight */}
        <View style={styles.aiInsight}>
          <Text style={styles.aiText}>
            Your dribbling consistency has improved — shooting is now your main limiter.
          </Text>
        </View>

      </ScrollView>

      {/* Start Training CTA */}
      <TouchableOpacity
        style={styles.startButton}
        onPress={() => navigation.navigate("LogTraining")}
      >
        <Text style={styles.startButtonText}>Start Training</Text>
      </TouchableOpacity>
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
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.text
  },
  subHeader: {
    fontSize: 14,
    color: COLORS.muted,
    marginBottom: 20
  },

  focusCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 20,
    marginBottom: 25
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

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10
  },

  drillCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10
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

  skillRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8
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

  aiInsight: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginTop: 15,
    marginBottom: 100
  },
  aiText: {
    fontSize: 14,
    color: COLORS.muted
  },

  startButton: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center"
  },
  startButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700"
  }
});

