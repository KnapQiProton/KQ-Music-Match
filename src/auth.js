import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.KQ_DATA_DIR
  ? path.resolve(process.env.KQ_DATA_DIR)
  : path.join(__dirname, "..", "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// In-memory rate limiting: key -> { count, lockedUntil }
const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

// In-memory session store: hashed token -> { userId, expiresAt }
// Also persisted inside users.json for resilience across server restarts
let db = loadDb();

export const MIN_PASSWORD_LENGTH = 8;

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

export class AuthValidationError extends Error {
  constructor(field, message) {
    super(message);
    this.name = "AuthValidationError";
    this.field = field;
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
  db = loadDb();
  const rawUsername = String(username ?? "").trim().replace(/\s+/g, " ");
  const rawEmail = String(email ?? "").trim();
  const rawPassword = String(password ?? "");
  const cleanDisplayName = sanitizeText(displayName, 50) || rawUsername;

  // Field: username
  if (!rawUsername) {
    throw new AuthValidationError("username", "Username is required.");
  }
  if (rawUsername.length < 2) {
    throw new AuthValidationError("username", "Username must be at least 2 characters long.");
  }
  if (rawUsername.length > 30) {
    throw new AuthValidationError("username", "Username cannot exceed 30 characters.");
  }
  if (!/^[a-zA-Z0-9_.\- ]+$/.test(rawUsername)) {
    throw new AuthValidationError("username", "Username may contain letters, numbers, spaces, dots, hyphens, and underscores.");
  }

  // Field: email
  if (!rawEmail) {
    throw new AuthValidationError("email", "Email address is required.");
  }
  const cleanEmail = sanitizeEmail(rawEmail);
  if (!cleanEmail) {
    throw new AuthValidationError("email", "Please enter a valid email address (e.g. name@domain.com).");
  }

  // Field: password
  if (!rawPassword) {
    throw new AuthValidationError("password", "Password is required.");
  }
  if (rawPassword.length < MIN_PASSWORD_LENGTH) {
    throw new AuthValidationError(
      "password",
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    );
  }

  // Check unique username and email (case-insensitive)
  const existingUser = db.users.find(
    (u) => u.username.toLowerCase() === rawUsername.toLowerCase()
  );
  if (existingUser) {
    throw new AuthValidationError("username", "This username is already taken. Please choose another.");
  }

  const existingEmail = db.users.find(
    (u) => u.email.toLowerCase() === cleanEmail.toLowerCase()
  );
  if (existingEmail) {
    throw new AuthValidationError("email", "An account with this email address already exists.");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(rawPassword, salt);
  const userId = `usr_${crypto.randomBytes(12).toString("hex")}`;

  const newUser = {
    id: userId,
    username: rawUsername,
    email: cleanEmail,
    displayName: cleanDisplayName,
    salt,
    hash,
    createdAt: Date.now(),
    data: {
      likes: [],
      dislikes: [],
      hiddenArtists: [],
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
  db = loadDb();
  const cleanIdent = String(identifier ?? "").trim().toLowerCase();
  const cleanPass = String(password ?? "");

  if (!cleanIdent) {
    throw new AuthValidationError("identifier", "Please enter your username or email.");
  }
  if (!cleanPass) {
    throw new AuthValidationError("password", "Please enter your password.");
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

function sessionKey(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days
  db.sessions[sessionKey(token)] = { userId, expiresAt };
  return token;
}

export function getUserByToken(token) {
  if (!token || typeof token !== "string") return null;
  db = loadDb();
  const hashed = sessionKey(token);
  let session = db.sessions[hashed];
  if (!session && db.sessions[token]) {
    // Sesi lama disimpan sebagai token mentah. Pindahkan ke bentuk hash.
    session = db.sessions[token];
    db.sessions[hashed] = session;
    delete db.sessions[token];
    saveDb();
  }
  if (!session) return null;

  if (session.expiresAt < Date.now()) {
    delete db.sessions[hashed];
    saveDb();
    return null;
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    delete db.sessions[hashed];
    saveDb();
    return null;
  }

  return sanitizeUser(user);
}

export function logoutUser(token) {
  if (!token || typeof token !== "string") return false;
  db = loadDb();
  const hashed = sessionKey(token);
  const existed = Boolean(db.sessions[hashed] || db.sessions[token]);
  delete db.sessions[hashed];
  delete db.sessions[token];
  if (existed) saveDb();
  return existed;
}

export function syncUserData(userId, incomingData = {}) {
  db = loadDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error("User not found.");

  if (!user.data) {
    user.data = { likes: [], dislikes: [], hiddenArtists: [], history: [], weights: null, theme: "dark", lang: "en" };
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

  // Merge dislikes safely
  if (Array.isArray(incomingData.dislikes)) {
    const currentMap = new Map((user.data.dislikes || []).map((t) => [String(t.id), t]));
    for (const item of incomingData.dislikes) {
      if (item && item.id) currentMap.set(String(item.id), item);
    }
    user.data.dislikes = Array.from(currentMap.values()).slice(0, 100);
  }

  // Merge hidden artists safely
  if (Array.isArray(incomingData.hiddenArtists)) {
    const currentMap = new Map(
      (user.data.hiddenArtists || []).map((item) => [String(item.artistId), item]),
    );
    for (const item of incomingData.hiddenArtists) {
      const artistId = Number(item?.artistId ?? item);
      if (artistId) {
        currentMap.set(String(artistId), {
          artistId,
          artist: String(item?.artist || "").slice(0, 200),
        });
      }
    }
    user.data.hiddenArtists = Array.from(currentMap.values()).slice(0, 50);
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
    data: user.data || { likes: [], dislikes: [], hiddenArtists: [], history: [], weights: null, theme: "dark", lang: "en" },
  };
}
