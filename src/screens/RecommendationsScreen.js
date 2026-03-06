import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { COLORS } from "../theme/colors";
import { getRecommendation } from "../lib/api";

export default function RecommendationsScreen() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);

  const handleGenerate = async () => {
    setLoading(true);

    try {
      // Replace later with real player data from Supabase
      const playerData = {
        finishing: 75,
        pace: 80,
        positioning: 70,
        stamina: 65,
      };

      const response = await getRecommendation(playerData);
      setData(response);
    } catch (error) {
      console.log("Backend error:", error);
    }

    setLoading(false);
  };

  return (
    <ScrollView style={styles.container}>
      {/* Generate Button */}
      <TouchableOpacity style={styles.generateButton} onPress={handleGenerate}>
        <Text style={styles.generateButtonText}>
          Generate This Week’s Plan
        </Text>
      </TouchableOpacity>

      {loading && (
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
          style={{ marginTop: 20 }}
        />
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

          {/* Skill Snapshot */}
          {data.skills && (
            <>
              <Text style={styles.sectionTitle}>Skill Snapshot</Text>
              <FlatList
                horizontal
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
              <Text style={styles.sectionTitle}>Next Session Plan</Text>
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
  generateButton: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 15,
  },
  generateButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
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

