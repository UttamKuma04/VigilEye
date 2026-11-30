import axios from "axios";

// An explicitly empty VITE_API_URL means "same origin", which is how the
// deployed build runs: the API, the websockets and the static app are all
// served from one host behind CloudFront. `??` rather than `||` so the
// empty string survives instead of falling back to the dev server.
const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const api = axios.create({ baseURL: `${API_BASE_URL}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refresh = localStorage.getItem("refresh");
      if (!refresh) {
        clearSession();
        return Promise.reject(error);
      }
      try {
        refreshing =
          refreshing ||
          axios.post(`${API_BASE_URL}/api/auth/refresh/`, { refresh });
        const { data } = await refreshing;
        refreshing = null;
        localStorage.setItem("access", data.access);
        original.headers.Authorization = `Bearer ${data.access}`;
        return api(original);
      } catch (refreshError) {
        refreshing = null;
        clearSession();
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export function clearSession() {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
  localStorage.removeItem("role");
  localStorage.removeItem("user");
}

export function wsBaseUrl() {
  if (API_BASE_URL) return API_BASE_URL.replace(/^http/, "ws");
  // Same-origin deploy: derive the socket URL from the page itself, so an
  // https page gets wss (a ws:// socket from an https page is blocked) and
  // no hostname has to be baked in at build time.
  const { protocol, host } = window.location;
  return `${protocol === "https:" ? "wss" : "ws"}://${host}`;
}

/**
 * Turns an axios error into a message safe to show a user, while logging
 * the real cause to the console. When err.response is missing, the request
 * never got a usable reply — almost always the backend being unreachable or
 * the browser's CORS policy silently blocking the response (e.g. the page
 * was opened via a different origin like 127.0.0.1 instead of localhost,
 * which CORS treats as a completely different site).
 */
export function describeApiError(err, fallback = "Something went wrong.") {
  if (err.response) {
    const data = err.response.data;
    if (data && typeof data === "object") {
      const msg = Object.values(data).flat().join(" ");
      if (msg) return msg;
    }
    console.error("API error response:", err.response.status, data);
    return `${fallback} (server returned ${err.response.status})`;
  }
  if (err.request) {
    console.error(
      "No response received for request to",
      err.config?.url,
      "— check that the backend is running and that this page's origin",
      window.location.origin,
      "is in the backend's CORS_ALLOWED_ORIGINS.",
      err
    );
    return `${fallback} Could not reach the server from ${window.location.origin} — it may be down, or this page's address isn't allowed by the server's CORS settings.`;
  }
  console.error("Request setup error:", err);
  return fallback;
}

export default api;
