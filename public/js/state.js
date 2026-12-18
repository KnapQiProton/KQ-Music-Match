import { DICT, DEFAULT_LANG, t, translateReason } from "./i18n.js";

export { DICT, DEFAULT_LANG, t, translateReason };

export const METHOD_IDS = ["sonic", "graph", "colisten", "era", "momentum", "wild", "taste"];

export function getMethodInfo(lang = "en") {
  const meta = DICT[lang]?.methods || DICT.en.methods;
  return [
    {
      id: "sonic",
      name: meta.sonic.name,
      reads: meta.sonic.reads,
      color: "var(--method-sonic)",
    },
    {
      id: "graph",
      name: meta.graph.name,
      reads: meta.graph.reads,
      color: "var(--method-graph)",
    },
    {
      id: "colisten",
      name: meta.colisten.name,
      reads: meta.colisten.reads,
      color: "var(--method-colisten)",
    },
    {
      id: "era",
      name: meta.era.name,
      reads: meta.era.reads,
      color: "var(--method-era)",
    },
    {
      id: "momentum",
      name: meta.momentum.name,
      reads: meta.momentum.reads,
      color: "var(--method-momentum)",
    },
    {
      id: "wild",
      name: meta.wild.name,
      reads: meta.wild.reads,
      color: "var(--method-wild)",
    },
    {
      id: "taste",
      name: meta.taste.name,
      reads: meta.taste.reads,
      color: "var(--method-taste)",
    },
  ];
}

export const METHOD_INFO = getMethodInfo("en");

export const DEFAULT_WEIGHTS = {
  sonic: 30,
  graph: 20,
  colisten: 15,
  era: 10,
  momentum: 10,
  wild: 5,
  taste: 10,
};

export function getPresets(lang = "en") {
  const p = DICT[lang]?.presets || DICT.en.presets;
  return [
    {
      id: "balanced",
      name: p.balanced.name,
      note: p.balanced.note,
      weights: { sonic: 30, graph: 20, colisten: 15, era: 10, momentum: 10, wild: 5, taste: 10 },
    },
    {
      id: "spotify",
      name: p.spotify.name,
      note: p.spotify.note,
      weights: { sonic: 40, graph: 10, colisten: 30, era: 5, momentum: 5, wild: 0, taste: 10 },
    },
    {
      id: "youtube",
      name: p.youtube.name,
      note: p.youtube.note,
      weights: { sonic: 15, graph: 45, colisten: 10, era: 5, momentum: 20, wild: 5, taste: 0 },
    },
    {
      id: "reels",
      name: p.reels.name,
      note: p.reels.note,
      weights: { sonic: 20, graph: 10, colisten: 5, era: 5, momentum: 45, wild: 15, taste: 0 },
    },
    {
      id: "close",
      name: p.close.name,
      note: p.close.note,
      weights: { sonic: 40, graph: 20, colisten: 20, era: 10, momentum: 5, wild: 0, taste: 5 },
    },
    {
      id: "adventurous",
      name: p.adventurous.name,
      note: p.adventurous.note,
      weights: { sonic: 10, graph: 10, colisten: 5, era: 5, momentum: 5, wild: 50, taste: 15 },
    },
    {
      id: "hits",
      name: p.hits.name,
      note: p.hits.note,
      weights: { sonic: 15, graph: 10, colisten: 5, era: 5, momentum: 50, wild: 5, taste: 10 },
    },
  ];
}

export const PRESETS = getPresets("en");

export const VIEWS = ["reco", "compare", "blend"];

export const COVER_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' fill='%23163b4d'/%3E%3Cg fill='none' stroke='%235f9cb5' stroke-width='2'%3E%3Ccircle cx='60' cy='60' r='30'/%3E%3Ccircle cx='60' cy='60' r='15'/%3E%3C/g%3E%3Ccircle cx='60' cy='60' r='3' fill='%236dd3f7'/%3E%3C/svg%3E";

export const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const STORAGE = {
  likes: "kq.likes.v1",
  dislikes: "kq.dislikes.v1",
  hiddenArtists: "kq.hiddenArtists.v1",
  history: "kq.history.v1",
  weights: "kq.weights.v1",
  method: "kq.method.v1",
  theme: "kq.theme.v1",
  lang: "kq.lang.v1",
  volume: "kq.volume.v1",
};

const LEGACY_STORAGE = {
  likes: "gema.likes.v1",
  history: "gema.history.v1",
  weights: "gema.weights.v1",
  method: "gema.method.v1",
  theme: "gema.theme.v1",
  lang: "gema.lang.v1",
  volume: "gema.volume.v1",
};

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export function safeUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(String(value), window.location.origin);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export function icon(name) {
  return `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

export function formatDuration(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return "0:00";
  const total = Math.round(value);
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, "0");
  return `${minutes}:${rest}`;
}

export function formatRank(rank, lang = "en") {
  const value = Number(rank);
  if (!Number.isFinite(value) || value <= 0) return lang === "id" ? "tidak tersedia" : "n/a";
  if (value >= 1_000_000) {
    return lang === "id"
      ? `${(value / 1_000_000).toFixed(1).replace(".", ",")} jt`
      : `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

export function formatDate(timestamp, lang = "en") {
  const value = Number(timestamp);
  if (!Number.isFinite(value)) return "";
  try {
    return new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-US", { day: "numeric", month: "short" }).format(new Date(value));
  } catch {
    return "";
  }
}

function readJson(key, fallback, legacyKey) {
  try {
    let raw = window.localStorage.getItem(key);
    if ((!raw || raw === "null" || raw === "undefined") && legacyKey) {
      raw = window.localStorage.getItem(legacyKey);
    }
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage bisa penuh atau diblokir. Lab tetap berjalan tanpa riwayat.
  }
}

export function loadLikes() {
  return loadSavedTracks(STORAGE.likes, LEGACY_STORAGE.likes);
}

export function loadDislikes() {
  return loadSavedTracks(STORAGE.dislikes, null);
}

function loadSavedTracks(key, legacyKey) {
  const raw = readJson(key, null, legacyKey) ?? [];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && Number.isFinite(Number(item.id)))
    .slice(0, 40)
    .map((item) => {
      const gain = item.gain == null || item.gain === "" ? null : Number(item.gain);
      return {
        id: Number(item.id),
        artistId: Number(item.artistId) || null,
        title: String(item.title || "Tanpa judul").slice(0, 200),
        artist: String(item.artist || "Artis tidak dikenal").slice(0, 200),
        album: String(item.album || "").slice(0, 200),
        cover: safeUrl(item.cover),
        year: Number(item.year) || null,
        bpm: Number(item.bpm) || null,
        gain: Number.isFinite(gain) ? gain : null,
        rank: Number(item.rank) || null,
        duration: Number(item.duration) || null,
        genres: Array.isArray(item.genres) ? item.genres.filter((genre) => typeof genre === "string").slice(0, 8) : [],
        preview: Boolean(item.preview),
        deezerUrl: safeUrl(item.deezerUrl),
        at: Number(item.at) || Date.now(),
      };
    });
}

export function saveLikes(likes) {
  writeJson(STORAGE.likes, likes.slice(0, 40));
}

export function saveDislikes(dislikes) {
  writeJson(STORAGE.dislikes, dislikes.slice(0, 40));
}

export function loadHiddenArtists() {
  const raw = readJson(STORAGE.hiddenArtists, null, null) ?? [];
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .map((item) => ({
      artistId: Number(item?.artistId ?? item),
      artist: String(item?.artist || "").slice(0, 200),
    }))
    .filter((item) => {
      if (!item.artistId || seen.has(item.artistId)) return false;
      seen.add(item.artistId);
      return true;
    })
    .slice(0, 50);
}

export function saveHiddenArtists(hiddenArtists) {
  writeJson(STORAGE.hiddenArtists, hiddenArtists.slice(0, 50));
}

export function loadHistory() {
  const raw = readJson(STORAGE.history, null, LEGACY_STORAGE.history) ?? [];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && Number.isFinite(Number(item.id)))
    .slice(0, 12)
    .map((item) => ({
      id: Number(item.id),
      title: String(item.title || "Tanpa judul").slice(0, 200),
      artist: String(item.artist || "Artis tidak dikenal").slice(0, 200),
      cover: safeUrl(item.cover),
      at: Number(item.at) || Date.now(),
    }));
}

export function saveHistory(history) {
  writeJson(STORAGE.history, history.slice(0, 12));
}

export function loadWeights() {
  const raw = readJson(STORAGE.weights, null, LEGACY_STORAGE.weights);
  const weights = {};
  for (const id of METHOD_IDS) {
    const value = Number(raw?.[id]);
    weights[id] = Number.isFinite(value) ? clamp(Math.round(value / 5) * 5, 0, 100) : DEFAULT_WEIGHTS[id];
  }
  return weights;
}

export function saveWeights(weights) {
  writeJson(STORAGE.weights, weights);
}

export function loadMethod() {
  try {
    const value = window.localStorage.getItem(STORAGE.method) || window.localStorage.getItem(LEGACY_STORAGE.method);
    return METHOD_IDS.includes(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveMethod(method) {
  try {
    window.localStorage.setItem(STORAGE.method, method);
  } catch {
    // Tidak masalah kalau preferensi ini tidak tersimpan.
  }
}

export function loadLang() {
  try {
    const val = window.localStorage.getItem(STORAGE.lang);
    if (val === "id" || val === "en") return val;
  } catch {}
  return "en"; // Default is English as requested!
}

export function saveLang(lang) {
  try {
    window.localStorage.setItem(STORAGE.lang, lang === "id" ? "id" : "en");
  } catch {}
}

export function loadTheme() {
  try {
    const val = window.localStorage.getItem(STORAGE.theme) || window.localStorage.getItem(LEGACY_STORAGE.theme);
    return val === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(STORAGE.theme, theme === "light" ? "light" : "dark");
  } catch {
    // Tema tetap berjalan untuk sesi ini walau preferensinya tidak tersimpan.
  }
}

export function loadVolume() {
  try {
    const raw = window.localStorage.getItem(STORAGE.volume) || window.localStorage.getItem(LEGACY_STORAGE.volume);
    const num = Number(raw);
    if (Number.isFinite(num) && num >= 0 && num <= 1) return num;
  } catch {}
  return 0.85; // Default volume: 85%
}

export function saveVolume(volume) {
  try {
    const safe = Math.max(0, Math.min(1, Number(volume) || 0));
    window.localStorage.setItem(STORAGE.volume, String(safe));
  } catch {}
}

export function likeFromTrack(track) {
  const gain = track.gain == null || track.gain === "" ? null : Number(track.gain);
  return {
    id: Number(track.id),
    artistId: Number(track.artistId) || null,
    title: String(track.title || "Tanpa judul"),
    artist: String(track.artist || "Artis tidak dikenal"),
    album: String(track.album || ""),
    cover: safeUrl(track.cover),
    year: Number(track.year) || null,
    bpm: Number(track.bpm) || null,
    gain: Number.isFinite(gain) ? gain : null,
    rank: Number(track.rank) || null,
    duration: Number(track.duration) || null,
    genres: Array.isArray(track.genres) ? track.genres.slice(0, 8) : [],
    preview: Boolean(track.preview),
    deezerUrl: safeUrl(track.deezerUrl),
    at: Date.now(),
  };
}

export function topGenres(likes, limit = 3) {
  const counts = new Map();
  for (const like of likes) {
    for (const genre of like.genres || []) {
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "id"))
    .slice(0, limit)
    .map(([genre]) => genre);
}

export function uniqueById(tracks) {
  const seen = new Set();
  return tracks.filter((track) => {
    const key = String(track?.id);
    if (!track?.id || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    method: options.method || "GET",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    throw new Error(payload?.error || `Permintaan gagal (${response.status}).`);
  }
  return payload;
}

import {
  clientGetChart,
  clientSearchTracks,
  clientGetSeed,
  clientGetLab,
} from "./clientLab.js";

const IS_STATIC_HOST =
  typeof window !== "undefined" &&
  (window.location.hostname.endsWith("github.io") ||
    window.location.protocol === "file:");

export async function getChart(signal) {
  if (IS_STATIC_HOST) return clientGetChart();
  try {
    const payload = await request("/api/chart", { signal });
    return Array.isArray(payload?.data) ? payload.data : [];
  } catch (err) {
    console.warn("[api] Chart API unavailable, using client-side fallback:", err.message);
    return clientGetChart();
  }
}

export async function searchTracks(query, signal) {
  if (IS_STATIC_HOST) return clientSearchTracks(query);
  try {
    const payload = await request(`/api/search?q=${encodeURIComponent(query)}`, { signal });
    return Array.isArray(payload?.data) ? payload.data : [];
  } catch (err) {
    console.warn("[api] Search API unavailable, using client-side fallback:", err.message);
    return clientSearchTracks(query);
  }
}

export async function getSeed(id, signal) {
  if (IS_STATIC_HOST) return clientGetSeed(id);
  try {
    const payload = await request(`/api/seed/${id}`, { signal });
    if (!payload?.seed) throw new Error("Data lagu tidak ditemukan.");
    return payload.seed;
  } catch (err) {
    console.warn("[api] Seed API unavailable, using client-side fallback:", err.message);
    return clientGetSeed(id);
  }
}

export async function getLab(id, likes, signal, wave = 0, options = {}) {
  const body = {
    likes,
    wave,
    dislikes: options.dislikes || [],
    hiddenArtistIds: options.hiddenArtistIds || [],
    focusId: options.focusId || null,
  };
  if (IS_STATIC_HOST) return clientGetLab(id, likes, wave, options);
  try {
    const payload = await request(`/api/lab/${id}`, {
      method: "POST",
      body,
      signal,
    });
    if (!payload?.methods || !payload?.seed) throw new Error("Lab tidak mengembalikan hasil.");
    return payload;
  } catch (err) {
    console.warn("[api] Lab API unavailable, using client-side fallback:", err.message);
    return clientGetLab(id, likes, wave, options);
  }
}
