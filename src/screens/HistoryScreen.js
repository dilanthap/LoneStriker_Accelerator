import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { COLORS } from "../theme/colors";
import { fetchHistory, deleteSession } from "../lib/api";
import { supabase } from "../lib/supabase";
import { useFocusEffect } from "@react-navigation/native";
import { useSkills } from "../context/SkillContext";

const SKILLS = [
  "shooting",
  "passing",
  "dribbling",
  "pace",
  "stamina",
  "ball_control",
  "weak_foot_ability",
];

const SKILL_DISPLAY = {
  shooting: "Shooting",
  passing: "Passing",
  dribbling: "Dribbling",
  pace: "Pace",
  stamina: "Stamina",
  ball_control: "Ball Control",
  weak_foot_ability: "Weak Foot",
};

// Per-skill accent colours used for bars, badges, and session card borders.
const SKILL_COLORS = {
  shooting: "#FF6B6B",
  passing: "#4ECDC4",
  dribbling: "#FFE66D",
  pace: "#A8E6CF",
  stamina: "#FF8B94",
  ball_control: "#C5A3FF",
  weak_foot_ability: "#FFB347",
};

const INITIAL_VISIBLE = 3;

export default function HistoryScreen() {
  const { skills } = useSkills();
  const [userId, setUserId] = useState(null);
  const [selectedSkill, setSelectedSkill] = useState("shooting");
  const [timeRange, setTimeRange] = useState("Week");
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedSessions, setExpandedSessions] = useState(new Set());
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  /* ── data fetching ─────────────────────────────────────────────── */

  const filterByTimeRange = (sessions) => {
    if (timeRange === "All") return sessions;
    const now = new Date();
    const cutoff = new Date();
    if (timeRange === "Week") cutoff.setDate(now.getDate() - 7);
    else if (timeRange === "Month") cutoff.setMonth(now.getMonth() - 1);
    return sessions.filter((s) => new Date(s.timestamp) >= cutoff);
  };

  const fetchHistoryData = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id;
      if (uid) setUserId(uid);
      const data = await fetchHistory(uid);
      setHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      // failed to fetch history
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

  useFocusEffect(
    useCallback(() => {
      fetchHistoryData();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchHistoryData();
  };

  /* ── derived data ──────────────────────────────────────────────── */

  // Returns { skill: { delta, current } } comparing first vs latest session.
  const computeProgress = (historyData) => {
    if (historyData.length < 2) return {};
    const first = historyData[historyData.length - 1].user_skills;
    const latest = historyData[0].user_skills;
    const result = {};
    SKILLS.forEach((skill) => {
      if (first[skill] !== undefined && latest[skill] !== undefined) {
        result[skill] = {
          delta: latest[skill] - first[skill],
          current: latest[skill],
        };
      }
    });
    return result;
  };

  const filteredHistory = filterByTimeRange(history);
  const progressData = computeProgress(filteredHistory);
  const maxChartBars = timeRange === "Week" ? 5 : timeRange === "Month" ? 10 : 15;
  const chartSessions = filteredHistory.slice(0, maxChartBars).reverse();
  const visibleSessions = filteredHistory.slice(0, visibleCount);
  const hasMore = filteredHistory.length > visibleCount;

  /* ── interaction handlers ──────────────────────────────────────── */

  const handleDeleteSession = (sessionId, index) => {
    Alert.alert(
      "Delete Session",
      "Are you sure you want to delete this training session? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteSession(sessionId, userId);
              // Remove from local state immediately
              setHistory((prev) => prev.filter((_, i) => i !== index));
              setExpandedSessions((prev) => {
                const next = new Set(prev);
                next.delete(index);
                return next;
              });
            } catch (e) {
              Alert.alert("Error", "Failed to delete session. Please try again.");
            }
          },
        },
      ]
    );
  };

  const toggleExpand = (index) => {
    setExpandedSessions((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  /* ── render ────────────────────────────────────────────────────── */

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <Text style={styles.title}>Training History</Text>

      {/* ── Skill Progress Card ─────────────────────────────────── */}
      <View style={styles.skillProgressCard}>
        <Text style={styles.cardTitle}>Skill Progress</Text>
        {SKILLS.map((skill) => {
          const info = progressData[skill];
          const delta = info?.delta ?? 0;
          // Always use live skills from SkillContext so Settings changes
          // are reflected immediately, regardless of session history.
          const current = skills[skill] ?? 0;
          const deltaColor =
            delta > 0 ? "#4CAF50" : delta < 0 ? "#EF4444" : COLORS.muted;
          const deltaStr =
            delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1);
          const barPct = `${(current / 10) * 100}%`;

          return (
            <View key={skill} style={styles.skillProgressRow}>
              <Text style={styles.skillProgressLabel}>
                {SKILL_DISPLAY[skill]}
              </Text>
              <View style={styles.skillProgressTrack}>
                <View
                  style={[
                    styles.skillProgressFill,
                    {
                      width: barPct,
                      backgroundColor: SKILL_COLORS[skill] || COLORS.primary,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.skillDelta, { color: deltaColor }]}>
                {deltaStr}
              </Text>
              <Text style={styles.skillCurrent}>{current}/10</Text>
            </View>
          );
        })}
        </View>

      {/* ── Skill Filter — horizontal scroll ───────────────────── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterScrollContent}
      >
        {SKILLS.map((skill) => (
          <FilterButton
            key={skill}
            label={SKILL_DISPLAY[skill]}
            active={selectedSkill === skill}
            color={SKILL_COLORS[skill]}
            onPress={() => setSelectedSkill(skill)}
          />
        ))}
      </ScrollView>

      {/* ── Time Range Filter ────────────────────────────────────── */}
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

      {/* ── Trend Chart ─────────────────────────────────────────── */}
      {chartSessions.length > 0 && (
        <View style={styles.graphCard}>
          <Text style={styles.cardTitle}>
            {SKILL_DISPLAY[selectedSkill]} Trend
          </Text>
          <View style={styles.chartContainer}>
            <View style={styles.yAxisContainer}>
              <Text style={styles.yAxisLabel}>10</Text>
              <Text style={styles.yAxisLabel}>5</Text>
              <Text style={styles.yAxisLabel}>1</Text>
            </View>
            <View style={styles.barsContainer}>
              {chartSessions.map((session, index) => {
                const skillValue = session.user_skills[selectedSkill] || 0;
                const barHeight = (skillValue / 10) * 120;
                return (
                  <View key={index} style={styles.barColumn}>
                    <Text style={styles.barValue}>{skillValue}</Text>
                    <View style={styles.barWrapper}>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: barHeight,
                            backgroundColor:
                              SKILL_COLORS[selectedSkill] || COLORS.primary,
                          },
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

      {/* ── Insight Card ────────────────────────────────────────── */}
      {filteredHistory.length > 0 && (
        <View
          style={[
            styles.insightCard,
            { borderLeftColor: SKILL_COLORS[selectedSkill] || COLORS.primary },
          ]}
        >
          <Text style={styles.insightTitle}>Insight</Text>
          <Text style={styles.insightText}>
            {progressData[selectedSkill]
              ? progressData[selectedSkill].delta > 0
                ? `${SKILL_DISPLAY[selectedSkill]} improved by +${progressData[selectedSkill].delta.toFixed(1)} this period. Keep it up.`
                : progressData[selectedSkill].delta < 0
                ? `${SKILL_DISPLAY[selectedSkill]} dropped by ${progressData[selectedSkill].delta.toFixed(1)} — try to train it more consistently.`
                : `${SKILL_DISPLAY[selectedSkill]} is stable at ${progressData[selectedSkill].current}/10 this period.`
              : `No ${SKILL_DISPLAY[selectedSkill].toLowerCase()} data in this period yet.`}
          </Text>
        </View>
      )}

      {/* ── Past Sessions ───────────────────────────────────────── */}
      <Text style={styles.sectionTitle}>Past Sessions</Text>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} />
      ) : filteredHistory.length === 0 ? (
        <Text style={styles.noDataText}>No training sessions logged yet.</Text>
      ) : (
        <>
          {visibleSessions.map((session, index) => {
            const isExpanded = expandedSessions.has(index);
            const focusSkill = session.focus_skill?.toLowerCase() ?? null;
            const accentColor =
              SKILL_COLORS[focusSkill] || COLORS.primary;
            const focusLabel = focusSkill
              ? `${focusSkill.charAt(0).toUpperCase() + focusSkill.slice(1)} Focus`
              : "Training Session";

            const drillLines = session.drill_results
              .filter((dr) => {
                if (dr.metric === "time")
                  return ["dribbling", "pace", "stamina"].includes(dr.skill);
                return true;
              })
              .map((dr) => {
                const label = dr.drill_name || dr.skill;
                if (dr.metric === "accuracy")
                  return { label, value: `${dr.actual}/${dr.target}` };
                if (dr.metric === "time")
                  return { label, value: `${dr.actual}s` };
                return { label, value: `${dr.actual}/${dr.target}` };
              });

            return (
              <TouchableOpacity
                key={index}
                style={[
                  styles.sessionCard,
                  { borderLeftColor: accentColor },
                ]}
                onPress={() => toggleExpand(index)}
                activeOpacity={0.8}
              >
                {/* Collapsed header */}
                <View style={styles.sessionCardHeader}>
                  <View style={styles.sessionCardLeft}>
                    <Text style={styles.sessionDate}>
                      {new Date(session.timestamp).toLocaleDateString(
                        "en-US",
                        {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        }
                      )}
                    </Text>
                    <Text style={styles.sessionFocus}>{focusLabel}</Text>
                  </View>
                  <View style={styles.sessionCardRight}>
                    <View
                      style={[
                        styles.skillBadge,
                        {
                          backgroundColor: accentColor + "22",
                          borderColor: accentColor,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.skillBadgeText,
                          { color: accentColor },
                        ]}
                      >
                        {SKILL_DISPLAY[focusSkill] || "General"}
                      </Text>
                    </View>
                    <Text style={styles.chevron}>
                      {isExpanded ? "▲" : "▼"}
                    </Text>
                  </View>
                </View>

                {/* Expanded drill detail */}
                {isExpanded && (
                  <View style={styles.sessionDetail}>
                    <View style={styles.sessionDetailDivider} />
                    {drillLines.length > 0 ? (
                      drillLines.map((d, i) => (
                        <View key={i} style={styles.drillResultRow}>
                          <Text style={styles.drillResultLabel}>
                            {d.label}
                          </Text>
                          <Text style={styles.drillResultValue}>
                            {d.value}
                          </Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.noDetailText}>
                        No drill data recorded.
                      </Text>
                    )}
                    {session.id && (
                      <TouchableOpacity
                        style={styles.deleteSessionBtn}
                        onPress={() => handleDeleteSession(session.id, index)}
                      >
                        <Text style={styles.deleteSessionText}>
                          Delete Session
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {/* Show more / Show less */}
          {hasMore && (
            <TouchableOpacity
              style={styles.showMoreButton}
              onPress={() => setVisibleCount((prev) => prev + 5)}
            >
              <Text style={styles.showMoreText}>
                Show {Math.min(5, filteredHistory.length - visibleCount)} more ▼
              </Text>
            </TouchableOpacity>
          )}
          {visibleCount > INITIAL_VISIBLE && (
            <TouchableOpacity
              style={styles.showMoreButton}
              onPress={() => {
                setVisibleCount(INITIAL_VISIBLE);
                setExpandedSessions(new Set());
              }}
            >
              <Text style={styles.showMoreText}>Show less ▲</Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </ScrollView>
  );
}

/* ── Sub-components ──────────────────────────────────────────────── */

function FilterButton({ label, active, color, onPress }) {
  const activeBg = color || COLORS.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.filterButton,
        active && { backgroundColor: activeBg },
      ]}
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

/* ── Styles ──────────────────────────────────────────────────────── */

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

  /* Skill progress card */
  skillProgressCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 14,
  },
  skillProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  skillProgressLabel: {
    width: 85,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "500",
  },
  skillProgressTrack: {
    flex: 1,
    height: 7,
    backgroundColor: "#2A2A2A",
    borderRadius: 4,
    overflow: "hidden",
    marginHorizontal: 8,
  },
  skillProgressFill: {
    height: "100%",
    borderRadius: 4,
  },
  skillDelta: {
    width: 40,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right",
  },
  skillCurrent: {
    width: 38,
    fontSize: 12,
    color: COLORS.muted,
    textAlign: "right",
  },

  /* Filters */
  filterScroll: {
    marginBottom: 8,
  },
  filterScrollContent: {
    paddingRight: 16,
  },
  filterRow: {
    flexDirection: "row",
    marginBottom: 12,
  },
  filterButton: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 6,
  },
  filterText: {
    color: COLORS.text,
    fontSize: 13,
  },
  filterTextActive: {
    color: "#000",
    fontWeight: "bold",
  },

  /* Trend chart */
  graphCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginTop: 4,
    marginBottom: 4,
  },
  chartContainer: {
    flexDirection: "row",
    height: 160,
    alignItems: "flex-end",
  },
  yAxisContainer: {
    width: 30,
    justifyContent: "space-between",
    paddingBottom: 24,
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
  barValue: {
    color: COLORS.muted,
    fontSize: 10,
    marginBottom: 3,
  },
  barWrapper: {
    height: 120,
    justifyContent: "flex-end",
    alignItems: "center",
    width: 30,
  },
  bar: {
    width: 24,
    borderRadius: 4,
  },
  barLabel: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 6,
    textAlign: "center",
  },

  /* Insight card */
  insightCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
    borderLeftWidth: 4,
  },
  insightTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 4,
  },
  insightText: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 19,
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "600",
    marginTop: 24,
    marginBottom: 12,
  },

  /* Session cards */
  sessionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
  },
  sessionCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sessionCardLeft: {
    flex: 1,
  },
  sessionCardRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sessionDate: {
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 2,
  },
  sessionFocus: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "600",
  },
  skillBadge: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  skillBadgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  chevron: {
    color: COLORS.muted,
    fontSize: 12,
    marginLeft: 4,
  },
  sessionDetail: {
    marginTop: 10,
  },
  sessionDetailDivider: {
    height: 1,
    backgroundColor: "#2A2A2A",
    marginBottom: 10,
  },
  drillResultRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  drillResultLabel: {
    color: COLORS.text,
    fontSize: 13,
    flex: 1,
    paddingRight: 8,
  },
  drillResultValue: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  noDetailText: {
    color: COLORS.muted,
    fontSize: 13,
    fontStyle: "italic",
  },
  deleteSessionBtn: {
    marginTop: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#EF4444",
    alignItems: "center",
  },
  deleteSessionText: {
    color: "#EF4444",
    fontSize: 13,
    fontWeight: "600",
  },

  /* Show more / less */
  showMoreButton: {
    alignItems: "center",
    paddingVertical: 12,
    marginBottom: 6,
  },
  showMoreText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "600",
  },

  noDataText: {
    color: COLORS.muted,
    fontSize: 16,
    textAlign: "center",
    marginTop: 20,
  },
});
