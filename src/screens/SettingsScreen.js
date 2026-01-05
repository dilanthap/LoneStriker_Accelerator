import React, { useEffect } from "react";
import { View, Text, StyleSheet, Alert } from "react-native";
import { COLORS } from "../theme/colors";
import { supabase } from "../lib/supabase";

export default function SettingsScreen() {

  useEffect(() => {
    console.log("SETTINGS SCREEN MOUNTED");

    const testSupabase = async () => {
      console.log("BEFORE SUPABASE CALL");
      try {
        const { data, error } = await supabase.auth.getSession();

        console.log("SUPABASE SESSION:", data);
        console.log("SUPABASE ERROR:", error);

        Alert.alert(
          "Supabase Test",
          error ? error.message : "Supabase connected successfully"
        );
      } catch (err) {
        console.log("SUPABASE CALL FAILED:", err);
        Alert.alert("Supabase Test", "Supabase call failed, check console");
      }
    };

    testSupabase();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.subtitle}>Testing Supabase connection…</Text>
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
  },
  subtitle: {
    color: COLORS.text,
    marginTop: 10
  }
});



