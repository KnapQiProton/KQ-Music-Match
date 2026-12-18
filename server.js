import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Readable, pipeline } from "node:stream";
import { getChart, getLab, getSeed, searchTracks } from "./src/lab.js";
import { deezer, deezerSafe } from "./src/deezer.js";
import {
  registerUser,
  loginUser,
  getUserByToken,
  logoutUser,
  syncUserData,
} from "./src/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DEV = process.env.NODE_ENV !== "production";
const audioCache = new Map();

app.disable("x-powered-by");
app.use(express.json({ limit: "256kb" }));

function parseTrackId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function apiError(res, status, message) {
  return res.status(status).json({ error: message });
}

const SESSION_COOKIE = "kq_session";
const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // seconds

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function getAuthToken(req) {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE]) return cookies[SESSION_COOKIE];
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return req.headers["x-auth-token"] || null;
}

function usesCookieAuth(req) {
  return Boolean(parseCookies(req)[SESSION_COOKIE]);
}

function setSessionCookie(req, res, token) {
  const secure =
    process.env.NODE_ENV === "production" ||
    req.secure ||
    req.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    `Max-Age=${SESSION_MAX_AGE}`,
    "SameSite=Lax",
  ];
  if (secure) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(req, res) {
  const secure =
    process.env.NODE_ENV === "production" ||
    req.secure ||
    req.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${SESSION_COOKIE}=`,
    "HttpOnly",
    "Path=/",
    "Max-Age=0",
    "SameSite=Lax",
  ];
  if (secure) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

// Permintaan POST yang diautentikasi hanya lewat cookie wajib berasal dari
// origin yang sama. Token Bearer (klien API lama) tidak tunduk ke cek ini.
function csrfGuard(req, res, next) {
  if (req.method === "GET" || req.method === "HEAD" || !usesCookieAuth(req)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const expected = `${req.protocol}://${req.headers.host}`;
    if (new URL(origin).origin !== expected) {
      return apiError(res, 403, "Origin tidak dikenal.");
    }
  } catch {
    return apiError(res, 403, "Origin tidak dikenal.");
  }
  return next();
}

app.use("/api/auth", csrfGuard);

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "kq-music-match", time: new Date().toISOString() });
});

// Authentication endpoints
app.post("/api/auth/register", (req, res) => {
  const { username, email, password, displayName } = req.body || {};
  try {
    const result = registerUser({ username, email, password, displayName });
    setSessionCookie(req, res, result.token);
    res.status(201).json({ ok: true, user: result.user });
  } catch (error) {
    res.status(400).json({
      ok: false,
      field: error.field || null,
      error: error.message || "Registration failed.",
    });
  }
});

app.post("/api/auth/login", (req, res) => {
  const { identifier, password } = req.body || {};
  try {
    const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const result = loginUser({ identifier, password, ip });
    setSessionCookie(req, res, result.token);
    res.json({ ok: true, user: result.user });
  } catch (error) {
    res.status(error.field ? 400 : 401).json({
      ok: false,
      field: error.field || null,
      error: error.message || "Login failed.",
    });
  }
});

app.post("/api/auth/logout", (req, res) => {
  const token = getAuthToken(req);
  if (token) logoutUser(token);
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get("/api/auth/me", (req, res) => {
  const token = getAuthToken(req);
  if (!token) return res.json({ ok: false, user: null });
  const user = getUserByToken(token);
  if (!user) return res.json({ ok: false, user: null });
  // Klien lama yang masih mengirim token Bearer dipindahkan ke cookie.
  if (!usesCookieAuth(req)) setSessionCookie(req, res, token);
  res.json({ ok: true, user });
});

app.post("/api/auth/sync", (req, res) => {
  const token = getAuthToken(req);
  if (!token) return apiError(res, 401, "Authentication required.");
  const user = getUserByToken(token);
  if (!user) return apiError(res, 401, "Session expired or invalid. Please sign in again.");
  try {
    const result = syncUserData(user.id, req.body || {});
    res.json({ ok: true, ...result });
  } catch (error) {
    apiError(res, 500, error.message || "Failed to sync user data.");
  }
});

app.get("/api/search", async (req, res) => {
  const query = String(req.query.q || "").trim();
  if (!query) return res.json({ data: [] });
  try {
    const data = await searchTracks(query);
    res.set("Cache-Control", "public, max-age=120");
    res.json({ data });
  } catch (error) {
    console.error("[search]", error);
    apiError(res, 502, "Pencarian ke Deezer gagal. Coba lagi sebentar.");
  }
});

app.get("/api/chart", async (req, res) => {
  try {
    const data = await getChart(6);
    res.set("Cache-Control", "public, max-age=600");
    res.json({ data });
  } catch (error) {
    console.error("[chart]", error);
    apiError(res, 502, "Chart Deezer sedang tidak bisa dibaca.");
  }
});

app.get("/api/seed/:id", async (req, res) => {
  const id = parseTrackId(req.params.id);
  if (!id) return apiError(res, 400, "ID track tidak valid.");
  try {
    const seed = await getSeed(id);
    res.set("Cache-Control", "public, max-age=300");
    res.json({ seed });
  } catch (error) {
    console.error("[seed]", error);
    apiError(res, 502, "Lagu ini tidak bisa dibaca dari Deezer.");
  }
});

async function labHandler(req, res) {
  const id = parseTrackId(req.params.id);
  if (!id) return apiError(res, 400, "ID track tidak valid.");
  const body = req.method === "POST" ? req.body || {} : {};
  const likes = body.likes;
  const rawWave = req.method === "POST" ? body.wave : req.query.wave;
  const wave = Number.isFinite(Number(rawWave)) ? Math.max(0, Math.floor(Number(rawWave))) : 0;
  const hiddenFromQuery = String(req.query.hiddenArtists || "")
    .split(",")
    .map((value) => Number(value.trim()))
    .filter(Boolean);
  const options = {
    dislikes: Array.isArray(body.dislikes) ? body.dislikes : [],
    hiddenArtistIds: Array.isArray(body.hiddenArtistIds) ? body.hiddenArtistIds : hiddenFromQuery,
    focusId: body.focusId ?? req.query.focusId ?? null,
  };
  try {
    const lab = await getLab(id, likes, wave, options);
    res.set("Cache-Control", "no-store");
    res.json(lab);
  } catch (error) {
    console.error("[lab]", error);
    apiError(res, 502, "Lab gagal disusun. Deezer mungkin sedang membatasi permintaan.");
  }
}

app.get("/api/lab/:id", labHandler);
app.post("/api/lab/:id", labHandler);

function previewExpiry(url) {
  const match = String(url).match(/exp=(\d+)/);
  return match ? Number(match[1]) * 1000 : null;
}

function isPreviewExpired(url) {
  if (!url) return true;
  const match = String(url).match(/exp=(\d+)/);
  if (!match) return false;
  const expMs = Number(match[1]) * 1000;
  return Date.now() >= expMs - 30_000;
}

async function findAlternatePreview(trackId) {
  try {
    const track = await deezerSafe(`/track/${trackId}`, null, { ttl: 60 * 1000 });
    if (!track?.title || !track?.artist?.name) return null;
    const query = `${track.artist.name} ${track.title}`.replace(/[^\w\s]/g, " ").trim();
    const searchRes = await deezerSafe(`/search/track?q=${encodeURIComponent(query)}&limit=6`, { data: [] }, { ttl: 60 * 1000 });
    for (const alt of (searchRes.data || [])) {
      if (alt.preview && Number(alt.id) !== Number(trackId)) {
        return alt.preview;
      }
    }
  } catch {}
  return null;
}

async function getPreviewUrl(trackId, forceRefresh = false) {
  if (!forceRefresh) {
    const cached = audioCache.get(trackId);
    if (cached && !isPreviewExpired(cached.url) && Date.now() < cached.expires) {
      return cached.url;
    }
  }
  let track = await deezer(`/track/${trackId}`, { force: true, ttl: 2 * 60 * 1000 }).catch(() => null);
  let previewUrl = track?.preview || null;
  if (!previewUrl || isPreviewExpired(previewUrl)) {
    previewUrl = await findAlternatePreview(trackId);
  }
  if (!previewUrl) return null;
  const expiry = previewExpiry(previewUrl);
  audioCache.set(trackId, {
    url: previewUrl,
    expires: expiry ? Math.min(expiry - 30_000, Date.now() + 4 * 60 * 1000) : Date.now() + 4 * 60 * 1000,
  });
  return previewUrl;
}

async function openPreview(url, range) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const upstream = await fetch(url, {
      headers: {
        ...(range ? { Range: range } : {}),
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://www.deezer.com/",
        "Accept": "*/*",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    return { upstream, controller };
  } catch (error) {
    clearTimeout(timer);
    throw error;
  }
}

app.get("/api/audio/:id", async (req, res) => {
  const id = parseTrackId(req.params.id);
  const force = Boolean(req.query.t || req.query.retry);
  const isId = req.headers["accept-language"]?.includes("id") || req.query.lang === "id";
  if (!id) return apiError(res, 400, isId ? "ID track tidak valid." : "Invalid track ID.");
  try {
    let url = await getPreviewUrl(id, force);
    if (!url) return apiError(res, 404, isId ? "Preview tidak tersedia untuk lagu ini." : "Preview unavailable for this track.");
    let { upstream, controller } = await openPreview(url, req.headers.range);
    if (!upstream.ok && upstream.status !== 206) {
      await upstream.body?.cancel().catch(() => {});
      audioCache.delete(id);
      url = await getPreviewUrl(id, true);
      if (url) {
        const retry = await openPreview(url, req.headers.range);
        upstream = retry.upstream;
        controller = retry.controller;
      }
    }
    if (!upstream.ok && upstream.status !== 206) {
      await upstream.body?.cancel().catch(() => {});
      return apiError(res, 502, isId ? "Preview dari Deezer tidak bisa diambil." : "Could not fetch preview from Deezer.");
    }
    res.status(upstream.status);
    for (const header of [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "last-modified",
      "etag",
    ]) {
      const value = upstream.headers.get(header);
      if (value) res.setHeader(header, value);
    }
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=300");
    if (!upstream.body) return res.end();

    const body = Readable.fromWeb(upstream.body);
    const stop = () => {
      if (!body.destroyed) body.destroy();
      if (!controller.signal.aborted) controller.abort();
    };
    res.on("close", () => {
      if (!res.writableEnded) stop();
    });
    pipeline(body, res, (error) => {
      if (!error || error.code === "ERR_STREAM_PREMATURE_CLOSE" || error.name === "AbortError") return;
      console.error("[audio stream]", error.message);
    });
  } catch (error) {
    console.error("[audio]", error);
    if (!res.headersSent) apiError(res, 502, isId ? "Preview tidak bisa diputar sekarang." : "Preview cannot be played right now.");
    else if (!res.writableEnded) res.destroy();
  }
});

app.use(
  express.static(path.join(__dirname, "public"), {
    maxAge: 0,
    etag: true,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith(".html") || filePath.endsWith(".js") || filePath.endsWith(".css")) {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
      }
    },
  }),
);

app.use("/api", (req, res) => {
  apiError(res, 404, "Endpoint tidak ditemukan.");
});

app.use((error, req, res, next) => {
  console.error("[server]", error);
  if (res.headersSent) return next(error);
  apiError(res, 500, "Terjadi kesalahan di server.");
});

const server = app.listen(PORT, () => {
  console.log(`KQ Music Match berjalan di http://localhost:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 4000).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
