import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// In-memory rate limiting: key -> { count, lockedUntil }
const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

// In-memory session store: token -> { userId, expiresAt }
// Also persisted inside users.json for resilience across server restarts
let db = loadDb();

function loadDb() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const raw = fs.readFileSync(USERS_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.users) && typeof parsed.sessions === "object") {
        return parsed;
      }
    }
  } catch (error) {
    console.error("[auth] Gagal memuat database users.json:", error.message);
  }
  return { users: [], sessions: {} };
}

function saveDb() {
  try {
    const tmp = `${USERS_FILE}.tmp.${Date.now()}`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf-8");
    fs.renameSync(tmp, USERS_FILE);
  } catch (error) {
    console.error("[auth] Gagal menyimpan users.json:", error.message);
  }
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password, storedHash, storedSalt) {
  try {
    const key = crypto.scryptSync(password, storedSalt, 64);
    const keyHex = key.toString("hex");
    const a = Buffer.from(keyHex, "hex");
    const b = Buffer.from(storedHash, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function sanitizeText(value, maxLen = 60) {
  return String(value ?? "")
    .trim()
    .replace(/[<>"']/g, "")
    .slice(0, maxLen);
}

function sanitizeEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  return valid ? email.slice(0, 100) : null;
}

export function registerUser({ username, email, password, displayName }) {
  const cleanUsername = sanitizeText(username, 30);
  const cleanEmail = sanitizeEmail(email);
  const cleanDisplayName = sanitizeText(displayName, 50) || cleanUsername;
  const cleanPassword = String(password ?? "");

  if (!cleanUsername || cleanUsername.length < 3) {
    throw new Error("Username must be at least 3 characters long.");
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(cleanUsername)) {
    throw new Error("Username may only contain letters, numbers, hyphens, and underscores.");
  }
  if (!cleanEmail) {
    throw new Error("Please enter a valid email address.");
  }
  if (!cleanPassword || cleanPassword.length < 6) {
    throw new Error("Password must be at least 6 characters long.");
  }

  // Check unique username and email (case-insensitive)
  const existing = db.users.find(
    (u) => u.username.toLowerCase() === cleanUsername.toLowerCase() || u.email.toLowerCase() === cleanEmail.toLowerCase()
  );
  if (existing) {
    if (existing.username.toLowerCase() === cleanUsername.toLowerCase()) {
      throw new Error("This username is already taken. Please choose another.");
    }
    throw new Error("An account with this email address already exists.");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(cleanPassword, salt);
  const userId = `usr_${crypto.randomBytes(12).toString("hex")}`;

  const newUser = {
    id: userId,
    username: cleanUsername,
    email: cleanEmail,
    displayName: cleanDisplayName,
    salt,
    hash,
    createdAt: Date.now(),
    data: {
      likes: [],
      history: [],
      weights: null,
      theme: "dark",
      lang: "en",
    },
  };

  db.users.push(newUser);

  // Auto-login session
  const token = createSession(userId);
  saveDb();

  return {
    user: sanitizeUser(newUser),
    token,
  };
}

export function loginUser({ identifier, password, ip = "127.0.0.1" }) {
  const cleanIdent = String(identifier ?? "").trim().toLowerCase();
  const cleanPass = String(password ?? "");

  if (!cleanIdent || !cleanPass) {
    throw new Error("Please enter both username/email and password.");
  }

  // Rate limiting check
  const rateKey = `${ip}:${cleanIdent}`;
  const attempt = loginAttempts.get(rateKey) || { count: 0, lockedUntil: 0 };
  const now = Date.now();

  if (attempt.lockedUntil > now) {
    const remainingMin = Math.ceil((attempt.lockedUntil - now) / 60000);
    throw new Error(`Too many failed login attempts. Please try again in ${remainingMin} minute(s).`);
  }

  const user = db.users.find(
    (u) => u.username.toLowerCase() === cleanIdent || u.email.toLowerCase() === cleanIdent
  );

  if (!user || !verifyPassword(cleanPass, user.hash, user.salt)) {
    attempt.count += 1;
    if (attempt.count >= MAX_ATTEMPTS) {
      attempt.lockedUntil = now + LOCKOUT_MS;
      attempt.count = 0;
    }
    loginAttempts.set(rateKey, attempt);
    throw new Error("Invalid username/email or password.");
  }

  // Reset rate limiting upon success
  loginAttempts.delete(rateKey);

  const token = createSession(user.id);
  saveDb();

  return {
    user: sanitizeUser(user),
    token,
  };
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days
  db.sessions[token] = { userId, expiresAt };
  return token;
}

export function getUserByToken(token) {
  if (!token || typeof token !== "string") return null;
  const session = db.sessions[token];
  if (!session) return null;

  if (session.expiresAt < Date.now()) {
    delete db.sessions[token];
    saveDb();
    return null;
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    delete db.sessions[token];
    saveDb();
    return null;
  }

  return sanitizeUser(user);
}

export function logoutUser(token) {
  if (token && db.sessions[token]) {
    delete db.sessions[token];
    saveDb();
    return true;
  }
  return false;
}

export function syncUserData(userId, incomingData = {}) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error("User not found.");

  if (!user.data) {
    user.data = { likes: [], history: [], weights: null, theme: "dark", lang: "en" };
  }

  // Merge likes safely
  if (Array.isArray(incomingData.likes)) {
    const currentLikesMap = new Map((user.data.likes || []).map((t) => [String(t.id), t]));
    for (const item of incomingData.likes) {
      if (item && item.id) {
        currentLikesMap.set(String(item.id), item);
      }
    }
    user.data.likes = Array.from(currentLikesMap.values()).slice(0, 100);
  }

  // Merge history safely
  if (Array.isArray(incomingData.history)) {
    const currentHistoryMap = new Map((user.data.history || []).map((t) => [String(t.id), t]));
    for (const item of incomingData.history) {
      if (item && item.id) {
        currentHistoryMap.set(String(item.id), item);
      }
    }
    user.data.history = Array.from(currentHistoryMap.values()).slice(0, 30);
  }

  // Merge custom weights
  if (incomingData.weights && typeof incomingData.weights === "object") {
    user.data.weights = incomingData.weights;
  }

  // Preferences
  if (incomingData.theme === "light" || incomingData.theme === "dark") {
    user.data.theme = incomingData.theme;
  }
  if (incomingData.lang === "id" || incomingData.lang === "en") {
    user.data.lang = incomingData.lang;
  }

  user.updatedAt = Date.now();
  saveDb();

  return {
    success: true,
    data: user.data,
  };
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName || user.username,
    createdAt: user.createdAt,
    data: user.data || { likes: [], history: [], weights: null, theme: "dark", lang: "en" },
  };
}
