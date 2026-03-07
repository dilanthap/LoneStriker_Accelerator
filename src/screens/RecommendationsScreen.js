import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { COLORS } from "../theme/colors";
import { useSkills } from "../context/SkillContext";
import { fetchTrainingPlan } from "../lib/api";

export default function RecommendationsScreen({ route }) {
  const { skills } = useSkills();
  const [data, setData] = useState(route?.params?.plan || null);
  const [loading, setLoading] = useState(!data);
  const [error, setError] = useState(null);

  // Load plan on mount if not passed via params
  useEffect(() => {
    if (!data) {
      loadPlan();
    }
  }, []);

  const loadPlan = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchTrainingPlan(skills);
      setData(response);
    } catch (err) {
      console.log("Error loading plan:", err);
      setError(err.message || "Failed to load recommendations");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {loading && (
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
          style={{ marginTop: 20 }}
        />
      )}

      {error && (
        <Text style={{ color: "red", margin: 10 }}>Error: {error}</Text>
      )}

      {!loading && data && (
        <>
          {/* Header */}
          <Text style={styles.title}>
            🎯 This Week's Focus: {data.focus || "Loading..."}
          </Text>
          <Text style={styles.subText}>
            {data.subtext || "Personalized based on your latest stats."}
          </Text>

          {/* Confidence Scores Breakdown */}
          {data.confidence_scores && Object.keys(data.confidence_scores).length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Model Confidence</Text>
              <View style={styles.confidenceSection}>
                {Object.entries(data.confidence_scores || {}).map(([skill, score]) => (
                  <View key={skill} style={styles.barRow}>
                    <Text style={styles.barLabel}>
                      {skill.charAt(0).toUpperCase() + skill.slice(1)} ({Math.round(score * 100)}%)
                    </Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${Math.round(score * 100)}%` },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Skill Snapshot */}
          {data.skills && (
            <>
              <Text style={styles.sectionTitle}>Skill Snapshot</Text>
              <FlatList
                horizontal
                scrollEnabled={false}
                data={data.skills}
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
            </>
          )}

          {/* Insights */}
          {data.insights && (
            <>
              <Text style={styles.sectionTitle}>Insights</Text>
              {data.insights.map((insight, index) => (
                <View key={index} style={styles.insightCard}>
                  <Text style={styles.insightText}>{insight}</Text>
                </View>
              ))}
            </>
          )}

          {/* Next Session Plan */}
          {data.nextSession && (
            <>
              <Text style={styles.sectionTitle}>Recommended Drills</Text>
              {Object.values(data.nextSession).flat().map((drill, index) => (
                <View key={index} style={styles.drillCard}>
                  <Text style={styles.drillType}>{drill.skill}</Text>
                  <Text style={styles.drillName}>{drill.name}</Text>
                  <Text style={styles.drillTime}>{drill.difficulty}</Text>
                </View>
              ))}
            </>
          )}

          {/* Confidence Reinforcement */}
          {data.confidence && (
            <View style={styles.confidenceCard}>
              <Text style={styles.confidenceText}>
                💪 {data.confidence}
              </Text>
            </View>
          )}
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
  confidenceSection: {
    backgroundColor: COLORS.cardBackground,
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
  },
  barRow: {
    marginBottom: 15,
  },
  barLabel: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: "600",
    marginBottom: 5,
  },
  barTrack: {
    height: 8,
    backgroundColor: "#e0e0e0",
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: 4,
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
