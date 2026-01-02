import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "../theme/colors";

export default function RecommendationsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>AI Recommendations</Text>
      <Text style={styles.text}>
        Your personalised training suggestions will appear here.
      </Text>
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
    color: COLORS.primary,
    fontSize: 24,
    marginBottom: 10
  },
  text: {
    color: COLORS.mutedText
  }
});
