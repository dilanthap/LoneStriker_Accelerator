import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { COLORS } from "../theme/colors";

export default function LoginScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Login</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate("Profile")}
      >
        <Text style={styles.buttonText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    padding: 20
  },
  title: {
    fontSize: 28,
    color: COLORS.text,
    marginBottom: 30
  },
  button: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 10
  },
  buttonText: {
    color: COLORS.text,
    textAlign: "center"
  }
});
