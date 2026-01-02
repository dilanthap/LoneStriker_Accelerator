import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "../theme/colors";

export default function HistoryScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Training History</Text>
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
    color: COLORS.text,
    fontSize: 24
  }
});
