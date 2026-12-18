import { buildFocus, buildMethods } from "./methods.js";
import { normalizeGenres } from "./genres.js";

const API = "https://api.deezer.com";

export function jsonp(url, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const callbackName = `kq_deezer_cb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const script = document.createElement("script");
    let timer = 0;

    window[callbackName] = (data) => {
      cleanup();
      resolve(data);
    };

    function cleanup() {
      if (timer) clearTimeout(timer);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    timer = setTimeout(() => {
      cleanup();
      reject(new Error("Deezer API request timed out"));
    }, timeoutMs);

    const separator = url.includes("?") ? "&" : "?";
    script.src = `${url}${separator}output=jsonp&callback=${callbackName}`;
    script.onerror = () => {
      cleanup();
      reject(new Error("Network error contacting Deezer API"));
    };
    document.head.appendChild(script);
  });
}

const clamp01 = (value) => Math.max(0, Math.min(1, value));

function yearFrom(value) {
  if (!value) return null;
  const match = String(value).match(/(19|20)\d{2}/);
  return match ? Number(match[0]) : null;
}

export function mapTrackClient(track, extra = {}) {
  const title = track.title || track.title_short || "Untitled Track";
  const artist = track.artist?.name || "Unknown Artist";
  return {
    id: track.id,
    title,
    artist,
    artistId: track.artist?.id || null,
    album: track.album?.title || "",
    albumId: track.album?.id || null,
    cover: track.album?.cover_medium || track.album?.cover_big || track.album?.cover || "",
    coverBig: track.album?.cover_big || track.album?.cover_xl || track.album?.cover_medium || "",
    duration: track.duration || extra.duration || null,
    rank: Number.isFinite(track.rank) ? track.rank : extra.rank || null,
    year:
      yearFrom(track.release_date) ||
      yearFrom(extra.release_date) ||
      yearFrom(track.album?.title) ||
      yearFrom(track.title) ||
      null,
    bpm: Number.isFinite(track.bpm) && track.bpm > 0 ? track.bpm : null,
    gain: Number.isFinite(track.gain) ? track.gain : null,
    preview: track.preview || extra.preview || null,
    deezerUrl: track.link || `https://www.deezer.com/track/${track.id}`,
    explicit: Boolean(track.explicit_lyrics),
    contributors: (track.contributors || []).map((person) => ({ id: person.id, name: person.name })),
    genres: normalizeGenres(extra.genres || []),
    label: extra.label || null,
    artistFans: extra.artistFans || null,
    relatedRank: extra.relatedRank || null,
    topPosition: extra.topPosition || null,
    sameArtist: Boolean(extra.sameArtist),
    sources: extra.sources || ["deezer"],
    ytUrl: null,
    ytVideoId: null,
    ytUpNextRank: null,
    spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`)}`,
    isViral: false,
    viralRank: null,
  };
}

export function featuresOfClient(track) {
  return {
    tempo: track.bpm ? clamp01((track.bpm - 55) / 130) : 0.45,
    loud: track.gain != null ? clamp01((track.gain + 22) / 22) : 0.55,
    year: track.year ? clamp01((track.year - 1955) / 71) : 0.85,
    pop: Number.isFinite(track.rank) && track.rank > 0 ? clamp01(track.rank / 1_000_000) : 0.25,
    dur: track.duration ? clamp01((track.duration - 60) / 360) : 0.35,
  };
}

export async function clientGetChart(limit = 6) {
  const json = await jsonp(`${API}/chart/0/tracks?limit=${limit}`);
  return (json.data || []).map((t) => mapTrackClient(t));
}

export async function clientSearchTracks(query, limit = 8) {
  const q = String(query || "").trim().slice(0, 120);
  if (!q) return [];
  const json = await jsonp(`${API}/search/track?q=${encodeURIComponent(q)}&limit=${limit}&order=RANKING`);
  return (json.data || []).map((t) => mapTrackClient(t));
}

export async function clientGetSeed(seedId) {
  const track = await jsonp(`${API}/track/${seedId}`);
  const [artist, album, related] = await Promise.all([
    track.artist?.id ? jsonp(`${API}/artist/${track.artist.id}`).catch(() => null) : Promise.resolve(null),
    track.album?.id ? jsonp(`${API}/album/${track.album.id}`).catch(() => null) : Promise.resolve(null),
    track.artist?.id ? jsonp(`${API}/artist/${track.artist.id}/related?limit=20`).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
  ]);
  const mapped = mapTrackClient(track, {
    genres: album?.genres?.data?.map((g) => g.name) || [],
    label: album?.label || null,
    release_date: album?.release_date || track.release_date,
    artistFans: artist?.nb_fan || null,
  });
  const seed = { ...mapped, features: featuresOfClient(mapped) };
  seed.related = (related.data || []).map((r) => ({
    id: r.id,
    name: r.name,
    picture: r.picture_medium || r.picture_big || "",
    fans: r.nb_fan || null,
  }));
  seed.relatedCount = seed.related.length;
  return seed;
}

export async function clientGetLab(seedId, likes = [], wave = 0, options = {}) {
  const seed = await clientGetSeed(seedId);
  const [artistTop, albumTracks, relatedTops] = await Promise.all([
    seed.artistId ? jsonp(`${API}/artist/${seed.artistId}/top?limit=12`).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    seed.albumId ? jsonp(`${API}/album/${seed.albumId}/tracks?limit=10`).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    Promise.all(
      (seed.related || []).slice(0, 6).map((rel, idx) =>
        jsonp(`${API}/artist/${rel.id}/top?limit=4`)
          .then((res) => ({ res, rel, idx }))
          .catch(() => ({ res: { data: [] }, rel, idx })),
      ),
    ),
  ]);

  const pool = new Map();
  const add = (raw, extra = {}) => {
    if (!raw?.id || Number(raw.id) === Number(seedId)) return;
    if (!pool.has(raw.id)) {
      pool.set(raw.id, mapTrackClient(raw, extra));
    }
  };

  (artistTop.data || []).forEach((t, i) => add(t, { sameArtist: true, topPosition: i + 1 }));
  (albumTracks.data || []).forEach((t) => add(t, { sameArtist: true }));
  relatedTops.forEach(({ res, rel, idx }) => {
    (res.data || []).forEach((t) => add(t, { relatedRank: idx + 1, artistFans: rel.fans }));
  });

  const allCandidates = Array.from(pool.values()).map((t) => ({ ...t, features: featuresOfClient(t) }));
  const W_SIZE = 20;
  const waveCount = Math.max(1, Math.ceil(allCandidates.length / W_SIZE));
  const safeWave = Math.max(0, Math.min(waveCount - 1, Number(wave) || 0));
  const candidates = allCandidates.slice(safeWave * W_SIZE, (safeWave + 1) * W_SIZE);

  const seedNeighbors = new Set((seed.related || []).map((a) => a.id));
  const withFeatures = (item) => ({ ...item, features: featuresOfClient(item) });
  const cleanDislikes = (options.dislikes || []).filter((item) => item && item.id).map(withFeatures);
  const context = {
    seedRelatedIds: seedNeighbors,
    seedNeighbors,
    neighborsByArtist: new Map(),
    seedFans: seed.artistFans,
    likes: (likes || []).filter((l) => l && l.id).map(withFeatures),
    dislikes: cleanDislikes,
    hiddenArtistIds: options.hiddenArtistIds || [],
  };
  const methods = buildMethods(seed, candidates, context);
  const focusId = Number(options.focusId) || null;
  const focusTrack = focusId ? candidates.find((c) => Number(c.id) === focusId) || null : null;
  const focus = focusTrack ? buildFocus(focusTrack, candidates, context) : null;

  return {
    seed,
    candidates,
    methods,
    focus,
    meta: {
      generatedAt: new Date().toISOString(),
      wave: safeWave,
      waveCount,
      candidateCount: candidates.length,
      likesUsed: likes.length,
      dislikesUsed: cleanDislikes.length,
      hiddenArtistsUsed: (options.hiddenArtistIds || []).length,
      focusUsed: Boolean(focus),
    },
  };
}
