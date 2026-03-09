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

/**
 * fetchWithTimeout — wraps fetch with a 10-second abort timeout.
 */
const fetchWithTimeout = (url, options = {}, timeoutMs = 15000) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() =>
    clearTimeout(id)
  );
};

/**
 * fetchTrainingPlan - POST the full player profile to get a personalised weekly plan.
 * payload should contain: shooting, passing, dribbling, pace, stamina,
 * ball_control, weak_foot_ability, preferred_training_frequency
 */
export const fetchTrainingPlan = async (payload) => {
  const res = await fetchWithTimeout(`${API_BASE}/recommend`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text}`);
  }
  return res.json();
};

/**
 * logSession - POST completed training session with drill results and updated skills.
 */
export const logSession = async (payload) => {
  const res = await fetchWithTimeout(`${API_BASE}/log-session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text}`);
  }
  return res.json();
};

/**
 * fetchHistory - GET user's training history.
 */
export const fetchHistory = async (userId) => {
  const url = userId
    ? `${API_BASE}/history?user_id=${encodeURIComponent(userId)}`
    : `${API_BASE}/history`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`History fetch failed: ${res.status}`);
  return res.json();
};
