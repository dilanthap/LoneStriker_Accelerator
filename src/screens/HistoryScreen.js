import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl
} from "react-native";
import { COLORS } from "../theme/colors";
import { API_BASE } from "../lib/api";
import { supabase } from "../lib/supabase";

export default function HistoryScreen() {
  const [selectedSkill, setSelectedSkill] = useState("Shooting");
  const [timeRange, setTimeRange] = useState("Week");
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = async () => {
    // include user id if authenticated so each player sees their own logs
    try {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      const url = userId
        ? `${API_BASE}/history?user_id=${encodeURIComponent(userId)}`
        : `${API_BASE}/history`;
      const res = await fetch(url);
      const data = await res.json();
      setHistory(data);
    } catch (err) {
      console.log("Failed to fetch history", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();

    // update history whenever the user signs in/out
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      fetchHistory();
    });
    return () => listener?.subscription?.unsubscribe();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchHistory();
  };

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

      {/* Progress Snapshot */}
      <View style={styles.snapshotRow}>
        <ProgressCard label="Shooting" value="+6%" trend="↑" />
        <ProgressCard label="Dribbling" value="-0.4s" trend="↓" />
        <ProgressCard label="Passing" value="+1%" trend="→" />
      </View>

      {/* Filters */}
      <View style={styles.filterRow}>
        {["Shooting", "Dribbling", "Passing"].map(skill => (
          <FilterButton
            key={skill}
            label={skill}
            active={selectedSkill === skill}
            onPress={() => setSelectedSkill(skill)}
          />
        ))}
      </View>

      <View style={styles.filterRow}>
        {["Week", "Month", "All"].map(range => (
          <FilterButton
            key={range}
            label={range}
            active={timeRange === range}
            onPress={() => setTimeRange(range)}
          />
        ))}
      </View>

      {/* Trend Graph Placeholder */}
      <View style={styles.graphCard}>
        <Text style={styles.cardTitle}>{selectedSkill} Trend</Text>
        <View style={styles.graphPlaceholder}>
          <Text style={styles.graphText}>Trend Graph</Text>
        </View>
      </View>

      {/* Insight Card */}
      <View style={styles.insightCard}>
        <Text style={styles.insightTitle}>Insight</Text>
        <Text style={styles.insightText}>
          Your {selectedSkill.toLowerCase()} performance is improving, but
          consistency drops under fatigue.
        </Text>
      </View>

      {/* Session Timeline */}
      <Text style={styles.sectionTitle}>Past Sessions</Text>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} />
      ) : history.length === 0 ? (
        <Text style={styles.noDataText}>No training sessions logged yet.</Text>
      ) : (
        history.map((session, index) => {
          const stats = session.drill_results
            // drop any time entries that clearly shouldn't exist (e.g. shooting drills)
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
              // fallback
              return `${label} ${dr.metric}: ${dr.actual}/${dr.target}`;
            })
            .join(" • ");

          return (
            <SessionCard
              key={index}
              date={new Date(session.timestamp).toLocaleDateString()}
              focus={`Training Session`}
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
      style={[
        styles.filterButton,
        active && styles.filterButtonActive
      ]}
    >
      <Text
        style={[
          styles.filterText,
          active && styles.filterTextActive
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
    padding: 20
  },
  title: {
    fontSize: 24,
    color: COLORS.text,
    fontWeight: "bold",
    marginBottom: 16
  },

  snapshotRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20
  },
  progressCard: {
    backgroundColor: COLORS.card,
    padding: 12,
    borderRadius: 12,
    width: "31%"
  },
  progressLabel: {
    color: COLORS.muted,
    fontSize: 12
  },
  progressValue: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 6
  },

  filterRow: {
    flexDirection: "row",
    marginBottom: 12
  },
  filterButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    marginRight: 8
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary
  },
  filterText: {
    color: COLORS.text,
    fontSize: 13
  },
  filterTextActive: {
    color: "#000",
    fontWeight: "bold"
  },

  graphCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginTop: 12
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12
  },
  graphPlaceholder: {
    height: 140,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center"
  },
  graphText: {
    color: COLORS.muted
  },

  insightCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 16,
    marginTop: 16
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#000",
    marginBottom: 6
  },
  insightText: {
    color: "#000",
    fontSize: 14
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "600",
    marginTop: 24,
    marginBottom: 12
  },

  sessionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10
  },
  sessionDate: {
    color: COLORS.muted,
    fontSize: 12
  },
  sessionFocus: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "600",
    marginTop: 4
  },
  sessionStats: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 4
  },

  noDataText: {
    color: COLORS.muted,
    fontSize: 16,
    textAlign: "center",
    marginTop: 20
  }
});

