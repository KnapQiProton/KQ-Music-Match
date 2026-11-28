import { deezerSafe } from "../deezer.js";

const VIRAL_PLAYLIST_IDS = [
  "16009451183", // TIKTOK VIRAL SONGS
  "16007954183", // TikTok Virals
  "16006662663", // TIKTOK VIRAL PHONK / FUNK HITS
];

const VIRAL_CACHE_TTL = 60 * 60 * 1000;
let viralCache = null;

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

export async function getViralTrackIndex() {
  if (viralCache && Date.now() < viralCache.expires) {
    return viralCache;
  }

  const map = new Map();
  const list = [];

  for (const playlistId of VIRAL_PLAYLIST_IDS) {
    const data = await deezerSafe(`/playlist/${playlistId}/tracks?limit=50`, { data: [] }, { ttl: VIRAL_CACHE_TTL });
    for (const [idx, track] of (data.data || []).entries()) {
      if (!track?.title) continue;
      const key = `${normalize(track.artist?.name)}:${normalize(track.title)}`;
      if (!map.has(key)) {
        const item = {
          title: track.title,
          artist: track.artist?.name || "",
          rank: track.rank || null,
          viralRank: idx + 1,
        };
        map.set(key, item);
        list.push(item);
      }
    }
  }

  viralCache = {
    map,
    list,
    expires: Date.now() + VIRAL_CACHE_TTL,
  };
  return viralCache;
}

export async function checkViralStatus(title, artist) {
  try {
    const cache = await getViralTrackIndex();
    const key = `${normalize(artist)}:${normalize(title)}`;
    if (cache.map.has(key)) {
      return cache.map.get(key);
    }
    // Cek judul saja jika unik
    const titleKey = normalize(title);
    if (titleKey.length > 5) {
      for (const [k, val] of cache.map) {
        if (k.endsWith(`:${titleKey}`)) {
          return val;
        }
      }
    }
  } catch (err) {
    console.warn("[viral] Gagal periksa status viral:", err.message);
  }
  return null;
}
