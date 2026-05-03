const TOKEN_KEY = "ingapp_token";
const USER_KEY = "ingapp_user";

/** Geliştirme: proxy `/api`; üretim: .env ile tam URL önerilir. */
function resolveApiBase() {
  const raw = import.meta.env.VITE_API_BASE_URL;
  if (typeof raw === "string" && raw.trim() !== "") return raw.trim().replace(/\/$/, "");
  return import.meta.env.DEV ? "" : "http://localhost:5000";
}

export const API_BASE = resolveApiBase();

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getUser() {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function parseBodyJson(text, response) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const t = text.trimStart();
    if (t.startsWith("<")) {
      throw new Error(
        `Sunucu JSON yerine HTML döndü (${response.status}). Backend’in çalıştığını ve ` +
          (import.meta.env.DEV ? "Vite’in /api proxy ayarının aktif olduğunu" : "VITE_API_BASE_URL doğru olduğunu") +
          ` kontrol edin. (${API_BASE || "aynı köken"})`
      );
    }
    throw new Error("Sunucudan beklenen olmayan yanıt (JSON parse hatası).");
  }
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  const data = parseBodyJson(text, response);
  if (!response.ok) {
    throw new Error(data?.message || `İstek başarısız (${response.status}).`);
  }
  return data;
}

export function createEventsConnection(onMessage) {
  const token = getToken();
  const es = new EventSource(`${API_BASE}/api/events${token ? `?token=${token}` : ""}`, {
    withCredentials: false,
  });
  es.onmessage = (event) => {
    try {
      onMessage(JSON.parse(event.data));
    } catch {
      // Ignore non-JSON messages.
    }
  };
  return es;
}
