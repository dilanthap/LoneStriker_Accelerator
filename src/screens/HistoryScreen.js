import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { COLORS } from "../theme/colors";
import { fetchHistory } from "../lib/api";
import { supabase } from "../lib/supabase";
import { useFocusEffect } from "@react-navigation/native";

export default function HistoryScreen() {
  const [selectedSkill, setSelectedSkill] = useState("shooting");
  const [timeRange, setTimeRange] = useState("Week");
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const filterByTimeRange = (sessions) => {
    if (timeRange === "All") return sessions;

    const now = new Date();
    const cutoff = new Date();

    if (timeRange === "Week") {
      cutoff.setDate(now.getDate() - 7);
    } else if (timeRange === "Month") {
      cutoff.setMonth(now.getMonth() - 1);
    }

    return sessions.filter((session) => {
      const sessionDate = new Date(session.timestamp);
      return sessionDate >= cutoff;
    });
  };

  const SKILLS = ["shooting", "passing", "dribbling", "pace", "stamina", "ball_control", "weak_foot_ability"];
  const SKILL_DISPLAY = {
    shooting: "Shooting",
    passing: "Passing",
    dribbling: "Dribbling",
    pace: "Pace",
    stamina: "Stamina",
    ball_control: "Ball Ctrl",
    weak_foot_ability: "Weak Foot",
  };

  const fetchHistoryData = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      const data = await fetchHistory(userId);
      setHistory(data);
    } catch (err) {
      console.log("Failed to fetch history", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistoryData();

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      fetchHistoryData();
    });
    return () => listener?.subscription?.unsubscribe();
  }, []);

  // Re-fetch history every time this tab comes into focus so newly completed
  // sessions appear immediately without requiring a manual pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      fetchHistoryData();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchHistoryData();
  };

  // Compute progress between first and latest session
  const computeProgress = (historyData) => {
    if (historyData.length < 2) return {};
    const first = historyData[historyData.length - 1].user_skills;
    const latest = historyData[0].user_skills;
    const result = {};
    SKILLS.forEach((skill) => {
      if (first[skill] !== undefined && latest[skill] !== undefined) {
        const delta = latest[skill] - first[skill];
        result[skill] = delta;
      }
    });
    return result;
  };

  const getFilteredSessions = () => filterByTimeRange(history);
  const filteredHistory = getFilteredSessions();
  const progressData = computeProgress(filteredHistory);

  // Get last 5 sessions for skill trend chart
  const getLast5Sessions = () => {
    return filteredHistory.slice(0, 5).reverse();
  };

  const last5Sessions = getLast5Sessions();

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Title */}
      <Text style={styles.title}>Training History</Text>

      {/* Progress Snapshot - Dynamic */}
      {filteredHistory.length > 0 && (
        <View style={styles.snapshotRow}>
          {SKILLS.map((skill) => {
            const delta = progressData[skill] || 0;
            const trend = delta > 0 ? "↑" : delta < 0 ? "↓" : "→";
            return (
              <ProgressCard
                key={skill}
                label={SKILL_DISPLAY[skill]}
                value={delta >= 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
                trend={trend}
              />
            );
          })}
        </View>
      )}

      {/* Filters - All 5 Skills */}
      <View style={styles.filterRow}>
        {SKILLS.map((skill) => (
          <FilterButton
            key={skill}
            label={SKILL_DISPLAY[skill]}
            active={selectedSkill === skill}
            onPress={() => setSelectedSkill(skill)}
          />
        ))}
      </View>

      <View style={styles.filterRow}>
        {["Week", "Month", "All"].map((range) => (
          <FilterButton
            key={range}
            label={range}
            active={timeRange === range}
            onPress={() => setTimeRange(range)}
          />
        ))}
      </View>

      {/* Skill Trend Chart - Real Bar Chart for Last 5 Sessions */}
      {last5Sessions.length > 0 && (
        <View style={styles.graphCard}>
          <Text style={styles.cardTitle}>{SKILL_DISPLAY[selectedSkill]} Trend</Text>
          <View style={styles.chartContainer}>
            <View style={styles.yAxisContainer}>
              <Text style={styles.yAxisLabel}>10</Text>
              <Text style={styles.yAxisLabel}>5</Text>
              <Text style={styles.yAxisLabel}>1</Text>
            </View>
            <View style={styles.barsContainer}>
              {last5Sessions.map((session, index) => {
                const skillValue = session.user_skills[selectedSkill] || 0;
                const barHeight = (skillValue / 10) * 120; // 120px max height

                return (
                  <View key={index} style={styles.barColumn}>
                    <View style={styles.barWrapper}>
                      <View
                        style={[
                          styles.bar,
                          { height: barHeight },
                        ]}
                      />
                    </View>
                    <Text style={styles.barLabel}>
                      {new Date(session.timestamp).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      )}

      {/* Insight Card */}
      {filteredHistory.length > 0 && (
        <View style={styles.insightCard}>
          <Text style={styles.insightTitle}>Insight</Text>
          <Text style={styles.insightText}>
            Your {SKILL_DISPLAY[selectedSkill].toLowerCase()} shows{" "}
            {progressData[selectedSkill] > 0
              ? "improvement"
              : progressData[selectedSkill] < 0
              ? "a slight decrease"
              : "stability"}{" "}
            over your training sessions.
          </Text>
        </View>
      )}

      {/* Session Timeline */}
      <Text style={styles.sectionTitle}>Past Sessions</Text>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} />
      ) : filteredHistory.length === 0 ? (
        <Text style={styles.noDataText}>No training sessions logged yet.</Text>
      ) : (
        filteredHistory.map((session, index) => {
          const stats = session.drill_results
            .filter((dr) => {
              if (dr.metric === "time") {
                return ["dribbling", "pace", "stamina"].includes(dr.skill);
              }
              return true;
            })
            .map((dr) => {
              const label = dr.drill_name || dr.skill;
              if (dr.metric === "accuracy") {
                return `${label}: ${dr.actual}/${dr.target}`;
              }
              if (dr.metric === "time") {
                return `${label}: ${dr.actual}s`;
              }
              return `${label} ${dr.metric}: ${dr.actual}/${dr.target}`;
            })
            .join(" • ");

          const focusLabel = session.focus_skill
            ? `${session.focus_skill.charAt(0).toUpperCase() + session.focus_skill.slice(1)} Focus`
            : "Training Session";

          return (
            <SessionCard
              key={index}
              date={new Date(session.timestamp).toLocaleDateString()}
              focus={focusLabel}
              stats={stats}
            />
          );
        })
      )}
    </ScrollView>
  );
}

/* ---------------- Components ---------------- */

function ProgressCard({ label, value, trend }) {
  return (
    <View style={styles.progressCard}>
      <Text style={styles.progressLabel}>{label}</Text>
      <Text style={styles.progressValue}>
        {trend} {value}
      </Text>
    </View>
  );
}

function FilterButton({ label, active, onPress }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.filterButton, active && styles.filterButtonActive]}
    >
      <Text
        style={[
          styles.filterText,
          active && styles.filterTextActive,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function SessionCard({ date, focus, stats }) {
  return (
    <View style={styles.sessionCard}>
      <Text style={styles.sessionDate}>{date}</Text>
      <Text style={styles.sessionFocus}>{focus}</Text>
      <Text style={styles.sessionStats}>{stats}</Text>
    </View>
  );
}

/* ---------------- Styles ---------------- */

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
    marginBottom: 16,
  },

  snapshotRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  progressCard: {
    backgroundColor: COLORS.card,
    padding: 12,
    borderRadius: 12,
    width: "18%",
  },
  progressLabel: {
    color: COLORS.muted,
    fontSize: 12,
  },
  progressValue: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 6,
  },

  filterRow: {
    flexDirection: "row",
    marginBottom: 12,
    flexWrap: "wrap",
  },
  filterButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary,
  },
  filterText: {
    color: COLORS.text,
    fontSize: 13,
  },
  filterTextActive: {
    color: "#000",
    fontWeight: "bold",
  },

  graphCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 16,
  },
  chartContainer: {
    flexDirection: "row",
    height: 160,
    alignItems: "flex-end",
  },
  yAxisContainer: {
    width: 30,
    justifyContent: "space-between",
    paddingBottom: 8,
  },
  yAxisLabel: {
    color: COLORS.muted,
    fontSize: 11,
    textAlign: "right",
  },
  barsContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    paddingLeft: 8,
  },
  barColumn: {
    alignItems: "center",
    flex: 1,
  },
  barWrapper: {
    height: 120,
    justifyContent: "flex-end",
    alignItems: "center",
    width: 30,
  },
  bar: {
    width: 24,
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  barLabel: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 6,
  },

  insightCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#000",
    marginBottom: 6,
  },
  insightText: {
    color: "#000",
    fontSize: 14,
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "600",
    marginTop: 24,
    marginBottom: 12,
  },

  sessionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  sessionDate: {
    color: COLORS.muted,
    fontSize: 12,
  },
  sessionFocus: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "600",
    marginTop: 4,
  },
  sessionStats: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 4,
  },

  noDataText: {
    color: COLORS.muted,
    fontSize: 16,
    textAlign: "center",
    marginTop: 20,
  },
});
