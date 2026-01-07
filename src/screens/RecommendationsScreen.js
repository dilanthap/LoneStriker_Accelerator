import React from "react";
import { View, Text, StyleSheet, ScrollView, FlatList } from "react-native";
import { COLORS } from "../theme/colors";

// Example static data
const skills = [
  { name: "Shooting", status: "Solid", trend: "→" },
  { name: "Dribbling", status: "Limiting", trend: "↓" },
  { name: "Passing", status: "Strong", trend: "↑" },
];

const insights = [
  "Your shooting accuracy drops 18% after dribbling — next plan emphasizes finishing after ball control.",
  "Passing accuracy is stable — maintenance drills only.",
  "Dribbling is your biggest limiter — it becomes the primary focus this week."
];

const nextSession = [
  { type: "Primary Drill", name: "Dribbling under pressure → finish", time: "20 min" },
  { type: "Support Drill", name: "First-touch shooting", time: "15 min" },
  { type: "Maintenance Drill", name: "Passing accuracy keep-sharp drill", time: "10 min" },
];

export default function RecommendationsScreen() {
  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <Text style={styles.title}>🎯 This Week's Focus: Dribbling</Text>
      <Text style={styles.subText}>
        Improving this unlocks your shooting consistency.
      </Text>

      {/* Skill Snapshot */}
      <Text style={styles.sectionTitle}>Skill Snapshot</Text>
      <FlatList
        horizontal
        data={skills}
        keyExtractor={(item) => item.name}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={styles.skillCard}>
            <Text style={styles.skillName}>{item.name}</Text>
            <Text style={styles.skillStatus}>{item.status}</Text>
            <Text style={styles.skillTrend}>{item.trend}</Text>
          </View>
        )}
      />

      {/* Insights */}
      <Text style={styles.sectionTitle}>Insights</Text>
      {insights.map((insight, index) => (
        <View key={index} style={styles.insightCard}>
          <Text style={styles.insightText}>{insight}</Text>
        </View>
      ))}

      {/* Next Session Plan */}
      <Text style={styles.sectionTitle}>Next Session Plan</Text>
      {nextSession.map((drill, index) => (
        <View key={index} style={styles.drillCard}>
          <Text style={styles.drillType}>{drill.type}</Text>
          <Text style={styles.drillName}>{drill.name}</Text>
          <Text style={styles.drillTime}>{drill.time}</Text>
        </View>
      ))}

      {/* Confidence Reinforcement */}
      <View style={styles.confidenceCard}>
        <Text style={styles.confidenceText}>
          💪 What’s working: Your passing accuracy is stable across all sessions — no extra focus needed.
        </Text>
      </View>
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
    fontSize: 24,
    color: COLORS.primary,
    fontWeight: "bold",
    marginBottom: 5,
  },
  subText: {
    fontSize: 14,
    color: COLORS.mutedText,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.primary,
    marginTop: 15,
    marginBottom: 10,
  },
  skillCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 15,
    borderRadius: 12,
    marginRight: 10,
    alignItems: "center",
    width: 120,
  },
  skillName: {
    fontWeight: "bold",
    fontSize: 16,
    marginBottom: 5,
    color: COLORS.text,
  },
  skillStatus: {
    fontSize: 14,
    color: COLORS.mutedText,
    marginBottom: 5,
  },
  skillTrend: {
    fontSize: 18,
  },
  insightCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
  },
  insightText: {
    fontSize: 14,
    color: COLORS.text,
  },
  drillCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
  },
  drillType: {
    fontSize: 12,
    fontWeight: "bold",
    color: COLORS.primary,
    marginBottom: 3,
  },
  drillName: {
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 3,
  },
  drillTime: {
    fontSize: 12,
    color: COLORS.mutedText,
  },
  confidenceCard: {
    backgroundColor: COLORS.successBackground,
    padding: 15,
    borderRadius: 12,
    marginTop: 15,
    marginBottom: 30,
  },
  confidenceText: {
    fontSize: 14,
    color: COLORS.successText,
  },
});

