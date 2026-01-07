import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { COLORS } from "../theme/colors";
import { supabase } from "../lib/supabase";

export default function SettingsScreen() {
  const [userEmail, setUserEmail] = useState(null);

  // Fetch current user info on mount
  useEffect(() => {
    const fetchUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.email) {
        setUserEmail(data.user.email);
      }
    };
    fetchUser();
  }, []);

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.log("LOGOUT ERROR:", error.message);
      Alert.alert("Error", "Failed to logout. Try again.");
      return;
    }
    console.log("USER LOGGED OUT");
    // ❌ No manual navigation needed
    // App.js conditional rendering will show Welcome automatically
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>

      {userEmail && <Text style={styles.info}>Logged in as: {userEmail}</Text>}

      <TouchableOpacity style={styles.button} onPress={handleLogout}>
        <Text style={styles.buttonText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 20,
    justifyContent: "center",
  },
  title: {
    color: COLORS.text,
    fontSize: 24,
    marginBottom: 20,
    textAlign: "center",
  },
  info: {
    color: COLORS.text,
    fontSize: 16,
    textAlign: "center",
    marginBottom: 30,
  },
  button: {
    backgroundColor: "#EF4444", // red for logout
    padding: 15,
    borderRadius: 8,
    marginTop: 10,
  },
  buttonText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "bold",
  },
});





