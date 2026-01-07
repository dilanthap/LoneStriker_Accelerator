import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch
} from "react-native";
import { COLORS } from "../theme/colors";

export default function LogTrainingScreen({ navigation }) {
  // Mock drill (later this comes from Dashboard)
  const drill = {
    name: "Weak Foot Wall Finishing",
    type: "shooting" // shooting | dribbling | passing
  };

  // Shooting state
  const [attempts, setAttempts] = useState(0);
  const [onTarget, setOnTarget] = useState(0);
  const [weakFoot, setWeakFoot] = useState(false);
  const [shotType, setShotType] = useState("Placement");

  const Counter = ({ label, value, setValue }) => (
    <View style={styles.counterRow}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.counterControls}>
        <TouchableOpacity
          style={styles.counterBtn}
          onPress={() => setValue(Math.max(0, value - 1))}
        >
          <Text style={styles.counterText}>–</Text>
        </TouchableOpacity>
        <Text style={styles.counterValue}>{value}</Text>
        <TouchableOpacity
          style={styles.counterBtn}
          onPress={() => setValue(value + 1)}
        >
          <Text style={styles.counterText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Drill Header */}
      <Text style={styles.title}>{drill.name}</Text>
      <Text style={styles.subtitle}>Shooting Drill</Text>

      {/* Shooting UI */}
      {drill.type === "shooting" && (
        <>
          <Counter label="Shots Attempted" value={attempts} setValue={setAttempts} />
          <Counter label="Shots on Target" value={onTarget} setValue={setOnTarget} />

          {/* Weak Foot */}
          <View style={styles.toggleRow}>
            <Text style={styles.label}>Weak Foot Used</Text>
            <Switch value={weakFoot} onValueChange={setWeakFoot} />
          </View>

          {/* Shot Type */}
          <Text style={styles.sectionTitle}>Shot Type</Text>
          <View style={styles.optionRow}>
            {["First-Time", "Placement", "Power"].map(type => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.optionBtn,
                  shotType === type && styles.optionActive
                ]}
                onPress={() => setShotType(type)}
              >
                <Text
                  style={[
                    styles.optionText,
                    shotType === type && styles.optionTextActive
                  ]}
                >
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {/* Save Button */}
      <TouchableOpacity
        style={styles.saveBtn}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.saveText}>Save & Next Drill</Text>
      </TouchableOpacity>
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 20
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.text
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.muted,
    marginBottom: 20
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.text,
    marginTop: 20,
    marginBottom: 10
  },

  label: {
    fontSize: 15,
    color: COLORS.text
  },

  counterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15
  },
  counterControls: {
    flexDirection: "row",
    alignItems: "center"
  },
  counterBtn: {
    backgroundColor: COLORS.card,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8
  },
  counterText: {
    fontSize: 20,
    color: COLORS.primary
  },
  counterValue: {
    marginHorizontal: 12,
    fontSize: 18,
    color: COLORS.text
  },

  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 15
  },

  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  optionBtn: {
    flex: 1,
    backgroundColor: COLORS.card,
    padding: 12,
    borderRadius: 10,
    marginHorizontal: 4,
    alignItems: "center"
  },
  optionActive: {
    backgroundColor: COLORS.primary
  },
  optionText: {
    color: COLORS.text
  },
  optionTextActive: {
    color: "#FFFFFF",
    fontWeight: "600"
  },

  saveBtn: {
    marginTop: "auto",
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 14,
    alignItems: "center"
  },
  saveText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700"
  }
});

