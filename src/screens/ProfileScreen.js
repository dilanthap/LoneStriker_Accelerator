import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { COLORS } from "../theme/colors";

export default function ProfileScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Athlete Profile</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate("MainApp")}
      >
        <Text style={styles.buttonText}>Save Profile</Text>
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
    color: COLORS.text,
    fontSize: 24,
    marginBottom: 20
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
