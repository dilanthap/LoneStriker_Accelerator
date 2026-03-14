import { API_BASE_URL } from "@env";

// Set API_BASE_URL in .env to match your network:
// - Android emulator: 10.0.2.2
// - iOS simulator: localhost
// - Physical device: your PC's local IP (ipconfig / ifconfig)
export const API_BASE = API_BASE_URL || "http://192.168.247.137:8000";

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

/**
 * deleteSession - DELETE a single training session by its Supabase row ID.
 */
export const deleteSession = async (sessionId, userId) => {
  const url = `${API_BASE}/history/${encodeURIComponent(sessionId)}?user_id=${encodeURIComponent(userId)}`;
  const res = await fetchWithTimeout(url, { method: "DELETE" });
  if (!res.ok) throw new Error(`Delete session failed: ${res.status}`);
  return res.json();
};

/**
 * deleteAccount - DELETE all user data and remove the auth account.
 */
export const deleteAccount = async (userId) => {
  const res = await fetchWithTimeout(
    `${API_BASE}/user/${encodeURIComponent(userId)}`,
    { method: "DELETE" }
  );
  if (!res.ok) throw new Error(`Delete account failed: ${res.status}`);
  return res.json();
};
