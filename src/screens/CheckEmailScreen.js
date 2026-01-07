import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "../theme/colors";

export default function CheckEmailScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Check your email</Text>
      <Text style={styles.text}>
        We’ve sent you a confirmation link. Please verify your email before logging in.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  title: {
    color: COLORS.text,
    fontSize: 26,
    marginBottom: 10,
    textAlign: "center",
  },
  text: {
    color: COLORS.text,
    textAlign: "center",
    fontSize: 16,
  },
});

