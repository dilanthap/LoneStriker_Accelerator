import axios from "axios";

// IMPORTANT:
// If using Android emulator → use 10.0.2.2
// If using physical phone → use your PC local IP (ipconfig)

const API = axios.create({
  baseURL: "http://192.168.18.7:8000", 
});

export const getRecommendation = async (playerData) => {
  const response = await API.post("/recommend", playerData);
  return response.data;
};
