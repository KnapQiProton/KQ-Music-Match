const STORAGE_KEY = "kq.auth.token.v1";
const LEGACY_STORAGE_KEY = "gema.auth.token.v1";

let currentToken = loadToken();
let currentUser = null;

function loadToken() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

function saveToken(token) {
  currentToken = token;
  try {
    if (token) {
      window.localStorage.setItem(STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {}
}

export function getToken() {
  return currentToken;
}

export function getUser() {
  return currentUser;
}

export async function fetchMe() {
  const token = getToken();
  if (!token) {
    currentUser = null;
    return null;
  }
  try {
    const res = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 404) {
    throw new Error("Cloud accounts require running the Node.js server. In static GitHub Pages demo, your library is saved locally in your browser.");
  }
  const json = await res.json().catch(() => null);
    if (json?.ok && json.user) {
      currentUser = json.user;
      return currentUser;
    }
    // Token expired or invalid
    saveToken(null);
    currentUser = null;
    return null;
  } catch {
    return null;
  }
}

export async function login({ identifier, password }) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  if (res.status === 404) {
    throw new Error("Cloud accounts require running the Node.js server. In static GitHub Pages demo, your library is saved locally in your browser.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || "Login failed.");
  }
  saveToken(json.token);
  currentUser = json.user;
  return { user: json.user, token: json.token };
}

export async function register({ username, email, password, displayName }) {
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password, displayName }),
  });
  if (res.status === 404) {
    throw new Error("Cloud accounts require running the Node.js server. In static GitHub Pages demo, your library is saved locally in your browser.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || "Registration failed.");
  }
  saveToken(json.token);
  currentUser = json.user;
  return { user: json.user, token: json.token };
}

export async function logout() {
  const token = getToken();
  if (token) {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {}
  }
  saveToken(null);
  currentUser = null;
  return true;
}

export async function syncUserData(data) {
  const token = getToken();
  if (!token) return null;
  try {
    const res = await fetch("/api/auth/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    if (res.status === 404) {
    throw new Error("Cloud accounts require running the Node.js server. In static GitHub Pages demo, your library is saved locally in your browser.");
  }
  const json = await res.json().catch(() => null);
    if (json?.ok && currentUser && json.data) {
      currentUser.data = json.data;
      return json.data;
    }
    return null;
  } catch {
    return null;
  }
}
