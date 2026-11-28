const STORAGE_KEY = "kq.auth.token.v1";
const LEGACY_STORAGE_KEY = "gema.auth.token.v1";
const LOCAL_ACCOUNTS_KEY = "kq.local_accounts.v1";

export class AuthError extends Error {
  constructor(message, field = null, status = 400) {
    super(message);
    this.name = "AuthError";
    this.field = field;
    this.status = status;
  }
}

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

function getLocalAccounts() {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts) {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {}
}

export function getToken() {
  return currentToken;
}

export function getUser() {
  return currentUser;
}

function registerLocalAccount({ username, email, password, displayName }) {
  const cleanUsername = String(username ?? "").trim();
  const cleanEmail = String(email ?? "").trim().toLowerCase();
  const cleanDisplayName = String(displayName ?? "").trim() || cleanUsername;
  const cleanPassword = String(password ?? "");

  if (!cleanUsername) {
    throw new AuthError("Username is required.", "username");
  }
  if (cleanUsername.length < 3) {
    throw new AuthError("Username must be at least 3 characters long.", "username");
  }
  if (cleanUsername.length > 30) {
    throw new AuthError("Username cannot exceed 30 characters.", "username");
  }
  if (/\s/.test(cleanUsername)) {
    throw new AuthError("Username cannot contain spaces. Use letters, numbers, hyphens (-), or underscores (_).", "username");
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(cleanUsername)) {
    throw new AuthError("Username may only contain letters, numbers, hyphens (-), and underscores (_).", "username");
  }

  if (!cleanEmail) {
    throw new AuthError("Email address is required.", "email");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new AuthError("Please enter a valid email address (e.g. name@domain.com).", "email");
  }

  if (!cleanPassword) {
    throw new AuthError("Password is required.", "password");
  }
  if (cleanPassword.length < 6) {
    throw new AuthError("Password must be at least 6 characters long.", "password");
  }

  const accounts = getLocalAccounts();
  const existingUser = accounts.find((u) => u.username.toLowerCase() === cleanUsername.toLowerCase());
  if (existingUser) {
    throw new AuthError("This username is already taken. Please choose another.", "username");
  }

  const existingEmail = accounts.find((u) => u.email.toLowerCase() === cleanEmail);
  if (existingEmail) {
    throw new AuthError("An account with this email address already exists.", "email");
  }

  const userId = `usr_local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const token = `tok_local_${userId}`;
  const newUser = {
    id: userId,
    username: cleanUsername,
    email: cleanEmail,
    displayName: cleanDisplayName,
    passwordHash: btoa(cleanPassword), // lightweight local obfuscation for client demo
    isLocal: true,
    createdAt: Date.now(),
    data: {
      likes: [],
      history: [],
      weights: null,
      theme: "dark",
      lang: "en",
    },
  };

  accounts.push(newUser);
  saveLocalAccounts(accounts);
  saveToken(token);
  currentUser = { ...newUser, passwordHash: undefined };
  return { user: currentUser, token };
}

function loginLocalAccount({ identifier, password }) {
  const cleanIdent = String(identifier ?? "").trim().toLowerCase();
  const cleanPass = String(password ?? "");

  if (!cleanIdent) {
    throw new AuthError("Please enter your username or email.", "identifier");
  }
  if (!cleanPass) {
    throw new AuthError("Please enter your password.", "password");
  }

  const accounts = getLocalAccounts();
  const found = accounts.find(
    (u) => u.username.toLowerCase() === cleanIdent || u.email.toLowerCase() === cleanIdent
  );

  if (!found || found.passwordHash !== btoa(cleanPass)) {
    throw new AuthError("Invalid username/email or password.", "general");
  }

  const token = `tok_local_${found.id}`;
  saveToken(token);
  currentUser = { ...found, passwordHash: undefined };
  return { user: currentUser, token };
}

export async function fetchMe() {
  const token = getToken();
  if (!token) {
    currentUser = null;
    return null;
  }

  // Check if session token is a local client account
  if (token.startsWith("tok_local_")) {
    const userId = token.replace("tok_local_", "");
    const accounts = getLocalAccounts();
    const found = accounts.find((u) => u.id === userId);
    if (found) {
      currentUser = { ...found, passwordHash: undefined };
      return currentUser;
    }
    saveToken(null);
    currentUser = null;
    return null;
  }

  try {
    const res = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 404) {
      // Fallback: check local accounts
      const accounts = getLocalAccounts();
      const found = accounts.find((u) => token.includes(u.id));
      if (found) {
        currentUser = { ...found, passwordHash: undefined };
        return currentUser;
      }
      return null;
    }
    const json = await res.json().catch(() => null);
    if (json?.ok && json.user) {
      currentUser = json.user;
      return currentUser;
    }
    saveToken(null);
    currentUser = null;
    return null;
  } catch {
    return null;
  }
}

export async function login({ identifier, password }) {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
    });

    if (res.status === 404) {
      // Offline / GitHub Pages fallback
      return loginLocalAccount({ identifier, password });
    }

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      throw new AuthError(json?.error || "Login failed.", json?.field || null, res.status);
    }
    saveToken(json.token);
    currentUser = json.user;
    return { user: json.user, token: json.token };
  } catch (err) {
    if (err instanceof AuthError) throw err;
    return loginLocalAccount({ identifier, password });
  }
}

export async function register({ username, email, password, displayName }) {
  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password, displayName }),
    });

    if (res.status === 404) {
      // Offline / GitHub Pages fallback
      return registerLocalAccount({ username, email, password, displayName });
    }

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      throw new AuthError(json?.error || "Registration failed.", json?.field || null, res.status);
    }
    saveToken(json.token);
    currentUser = json.user;
    return { user: json.user, token: json.token };
  } catch (err) {
    if (err instanceof AuthError) throw err;
    return registerLocalAccount({ username, email, password, displayName });
  }
}

export async function logout() {
  const token = getToken();
  if (token && !token.startsWith("tok_local_")) {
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

  if (token.startsWith("tok_local_") || currentUser?.isLocal) {
    const accounts = getLocalAccounts();
    const idx = accounts.findIndex((u) => u.id === currentUser?.id);
    if (idx !== -1) {
      accounts[idx].data = {
        ...accounts[idx].data,
        ...data,
      };
      saveLocalAccounts(accounts);
      currentUser = { ...accounts[idx], passwordHash: undefined };
      return currentUser.data;
    }
    return null;
  }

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
      return null;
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
