import axios from "axios";

// IMPORTANT:
// If using Android emulator → use 10.0.2.2
// If using physical phone → use your PC local IP (ipconfig)

// base URL used for fetch-style requests (home screen)
// **make sure this matches your network configuration**
// - Android emulator: 10.0.2.2
// - iOS simulator: localhost
// - physical device: use your PC's local IP (ipconfig)
// Use your Mac's LAN IP and backend port so Expo Go on a physical
// Android device can reach the FastAPI server.
export const API_BASE = "http://192.168.18.59:8000";  // adjust as needed

const API = axios.create({
  baseURL: "http://192.168.18.59:8000", // adjust if your port or IP differs
});

export const getRecommendation = async (playerData) => {
  const response = await API.post("/recommend", playerData);
  return response.data;
};

/**
 * fetchTrainingPlan - POST a skills object using native fetch.
 * keeps callers decoupled from axios and allows easier error handling.
 */
export const fetchTrainingPlan = async (skills) => {
  const res = await fetch(`${API_BASE}/recommend`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(skills),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text}`);
  }
  return res.json();
};
