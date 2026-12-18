const STORAGE_KEY = "kq.auth.token.v1";
const LEGACY_STORAGE_KEY = "gema.auth.token.v1";
const LOCAL_ACCOUNTS_KEY = "kq.local_accounts.v1";

export const MIN_PASSWORD_LENGTH = 8;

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

// Token hanya disimpan untuk akun lokal mode statis. Sesi server memakai
// cookie httpOnly, jadi token server tidak pernah disimpan di JavaScript.
export function getToken() {
  return currentToken;
}

export function getUser() {
  return currentUser;
}

function isLocalToken(token) {
  return typeof token === "string" && token.startsWith("tok_local_");
}

function encodePassword(password) {
  // btoa hanya menerima Latin-1. Encode UTF-8 dulu supaya kata sandi
  // non-ASCII tidak melempar InvalidCharacterError.
  return btoa(unescape(encodeURIComponent(password)));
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

function findLocalAccountByToken(token) {
  if (!isLocalToken(token)) return null;
  const userId = token.replace("tok_local_", "");
  return getLocalAccounts().find((u) => u.id === userId) || null;
}

function publicLocalUser(account) {
  const { passwordHash, ...rest } = account || {};
  return rest;
}

function registerLocalAccount({ username, email, password, displayName }) {
  const cleanUsername = String(username ?? "").trim().replace(/\s+/g, " ");
  const cleanEmail = String(email ?? "").trim().toLowerCase();
  const cleanDisplayName = String(displayName ?? "").trim() || cleanUsername;
  const cleanPassword = String(password ?? "");

  if (!cleanUsername) {
    throw new AuthError("Username is required.", "username");
  }
  if (cleanUsername.length < 2) {
    throw new AuthError("Username must be at least 2 characters long.", "username");
  }
  if (cleanUsername.length > 30) {
    throw new AuthError("Username cannot exceed 30 characters.", "username");
  }
  if (!/^[a-zA-Z0-9_.\- ]+$/.test(cleanUsername)) {
    throw new AuthError("Username may contain letters, numbers, spaces, dots, hyphens (-), and underscores (_).", "username");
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
  if (cleanPassword.length < MIN_PASSWORD_LENGTH) {
    throw new AuthError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`, "password");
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
    passwordHash: encodePassword(cleanPassword),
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
  currentUser = publicLocalUser(newUser);
  return { user: currentUser, token };
}

function loginLocalAccount({ identifier, password }) {
  const cleanIdent = String(identifier ?? "").trim().replace(/\s+/g, " ").toLowerCase();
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

  if (!found || found.passwordHash !== encodePassword(cleanPass)) {
    throw new AuthError("Invalid username/email or password.", "general");
  }

  const token = `tok_local_${found.id}`;
  saveToken(token);
  currentUser = publicLocalUser(found);
  return { user: currentUser, token };
}

async function fetchMeWithToken(token) {
  const res = await fetch("/api/auth/me", {
    credentials: "same-origin",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (res.status === 404) return { notFound: true };
  const json = await res.json().catch(() => null);
  return json?.ok && json.user ? { user: json.user } : { user: null };
}

export async function fetchMe() {
  // Akun lokal mode statis tetap dilayani dari localStorage.
  const local = findLocalAccountByToken(currentToken);
  if (local) {
    currentUser = publicLocalUser(local);
    return currentUser;
  }

  try {
    const byCookie = await fetchMeWithToken(null);
    if (byCookie.notFound) {
      currentUser = null;
      return null;
    }
    if (byCookie.user) {
      currentUser = byCookie.user;
      // Migrasi selesai: token lama di localStorage tidak dipakai lagi.
      if (currentToken && !isLocalToken(currentToken)) saveToken(null);
      return currentUser;
    }
  } catch {
    // Lanjut ke migrasi token lama di bawah.
  }

  // Browser dengan token server lama di localStorage: validasi sekali lewat
  // Bearer. Server membalas dengan cookie baru, lalu token lokal dibuang.
  if (currentToken && !isLocalToken(currentToken)) {
    try {
      const byToken = await fetchMeWithToken(currentToken);
      if (byToken.user) {
        currentUser = byToken.user;
        saveToken(null);
        return currentUser;
      }
      if (byToken.notFound) return null;
    } catch {
      return null;
    }
  }

  currentUser = null;
  return null;
}

export async function login({ identifier, password }) {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "same-origin",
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
    currentUser = json.user;
    return { user: json.user, token: null };
  } catch (err) {
    if (err instanceof AuthError) throw err;
    return loginLocalAccount({ identifier, password });
  }
}

export async function register({ username, email, password, displayName }) {
  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      credentials: "same-origin",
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
    currentUser = json.user;
    return { user: json.user, token: null };
  } catch (err) {
    if (err instanceof AuthError) throw err;
    return registerLocalAccount({ username, email, password, displayName });
  }
}

export async function logout() {
  const token = getToken();
  if (isLocalToken(token)) {
    saveToken(null);
    currentUser = null;
    return true;
  }
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch {}
  saveToken(null);
  currentUser = null;
  return true;
}

export async function syncUserData(data) {
  if (!currentUser) return null;

  if (currentUser.isLocal || isLocalToken(currentToken)) {
    const accounts = getLocalAccounts();
    const idx = accounts.findIndex((u) => u.id === currentUser?.id);
    if (idx !== -1) {
      accounts[idx].data = {
        ...accounts[idx].data,
        ...data,
      };
      saveLocalAccounts(accounts);
      currentUser = publicLocalUser(accounts[idx]);
      return currentUser.data;
    }
    return null;
  }

  try {
    const res = await fetch("/api/auth/sync", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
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
