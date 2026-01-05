import { View, Text, Button } from "react-native";
import { supabase } from "../lib/supabase";

export default function TestSupabaseScreen() {
  const testConnection = async () => {
    const { data, error } = await supabase
      .from("test")
      .select("*");

    if (error) {
      console.log("Supabase error:", error.message);
    } else {
      console.log("Supabase data:", data);
    }
  };

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Text>Supabase Connection Test</Text>
      <Button title="Test Supabase" onPress={testConnection} />
    </View>
  );
}
