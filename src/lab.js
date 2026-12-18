import { deezer, deezerSafe, mapLimit } from "./deezer.js";
import { buildFocus, buildMethods } from "./methods.js";
import { normalizeGenres } from "./genres.js";
import { getYoutubeUpNext } from "./providers/youtube.js";
import { getSpotifyRecommendations, getSpotifyUrl } from "./providers/spotify.js";
import { getViralTrackIndex } from "./providers/viral.js";

const LAB_TTL = 20 * 60 * 1000;
const labCache = new Map();
const labInflight = new Map();

const WAVE_SIZE = 20;
const MAX_WAVES = 5;
const MAX_RELATED = 20;
const TOP_PER_RELATED = 10;
const SEED_TOP_LIMIT = 12;
const ALBUM_TRACK_LIMIT = 12;
const MAX_NEIGHBOR_ARTISTS = 15;

const clamp01 = (value) => Math.max(0, Math.min(1, value));

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function yearFrom(value) {
  if (!value) return null;
  const match = String(value).match(/(19|20)\d{2}/);
  return match ? Number(match[0]) : null;
}

function mapTrack(track, extra = {}) {
  const title = track.title || track.title_short || "Tanpa judul";
  const artist = track.artist?.name || "Artis tidak dikenal";
  return {
    id: track.id,
    title,
    artist,
    artistId: track.artist?.id || null,
    album: track.album?.title || "",
    albumId: track.album?.id || null,
    cover:
      track.album?.cover_medium ||
      track.album?.cover_big ||
      track.album?.cover ||
      "",
    coverBig:
      track.album?.cover_big ||
      track.album?.cover_xl ||
      track.album?.cover_medium ||
      "",
    duration: track.duration || extra.duration || null,
    rank: Number.isFinite(track.rank) ? track.rank : extra.rank || null,
    year:
      yearFrom(track.release_date) ||
      yearFrom(extra.release_date) ||
      yearFrom(track.album?.title) ||
      yearFrom(extra.album) ||
      yearFrom(track.title) ||
      null,
    bpm: Number.isFinite(track.bpm) && track.bpm > 0 ? track.bpm : null,
    gain: Number.isFinite(track.gain) ? track.gain : null,
    preview: track.preview || extra.preview || null,
    deezerUrl: track.link || `https://www.deezer.com/track/${track.id}`,
    explicit: Boolean(track.explicit_lyrics),
    contributors: (track.contributors || []).map((person) => ({
      id: person.id,
      name: person.name,
    })),
    genres: normalizeGenres(extra.genres || []),
    label: extra.label || null,
    artistFans: extra.artistFans || null,
    relatedRank: extra.relatedRank || null,
    topPosition: extra.topPosition || null,
    sameArtist: Boolean(extra.sameArtist),
    sources: extra.sources || ["deezer"],
    ytUrl: extra.ytUrl || null,
    ytVideoId: extra.ytVideoId || null,
    ytUpNextRank: extra.ytUpNextRank || null,
    spotifyUrl: extra.spotifyUrl || getSpotifyUrl(title, artist),
    isViral: Boolean(extra.isViral),
    viralRank: extra.viralRank || null,
  };
}

function featuresOf(track) {
  return {
    tempo: track.bpm ? clamp01((track.bpm - 55) / 130) : 0.45,
    loud: track.gain != null ? clamp01((track.gain + 22) / 22) : 0.55,
    year: track.year ? clamp01((track.year - 1955) / 71) : 0.85,
    pop: Number.isFinite(track.rank) && track.rank > 0 ? clamp01(track.rank / 1_000_000) : 0.25,
    dur: track.duration ? clamp01((track.duration - 60) / 360) : 0.35,
  };
}

function withFeatures(track) {
  return { ...track, features: featuresOf(track) };
}

async function loadSeed(seedId) {
  const track = await deezer(`/track/${seedId}`, { ttl: 60 * 60 * 1000 });
  const [artist, album, relatedResponse] = await Promise.all([
    track.artist?.id ? deezerSafe(`/artist/${track.artist.id}`, null, { ttl: 6 * 60 * 60 * 1000 }) : Promise.resolve(null),
    track.album?.id ? deezerSafe(`/album/${track.album.id}`, null, { ttl: 6 * 60 * 60 * 1000 }) : Promise.resolve(null),
    track.artist?.id ? deezerSafe(`/artist/${track.artist.id}/related?limit=20`, { data: [] }, { ttl: 6 * 60 * 60 * 1000 }) : Promise.resolve({ data: [] }),
  ]);
  let preview = track.preview || null;
  if (!preview && track.title && track.artist?.name) {
    const alts = await deezerSafe(`/search/track?q=${encodeURIComponent(`${track.artist.name} ${track.title}`)}&limit=4`, { data: [] });
    const match = alts.data?.find((a) => a.preview);
    if (match) preview = match.preview;
  }
  const seed = withFeatures(
    mapTrack(track, {
      genres: album?.genres?.data?.map((genre) => genre.name) || [],
      label: album?.label || null,
      release_date: album?.release_date || track.release_date,
      artistFans: artist?.nb_fan || null,
      preview,
    }),
  );
  seed.related = (relatedResponse.data || []).map((item) => ({
    id: item.id,
    name: item.name,
    picture: item.picture_medium || item.picture_big || "",
    fans: item.nb_fan || null,
  }));
  seed.relatedCount = seed.related.length;
  return { seed, artist, album, related: seed.related };
}

function dedupeKey(track) {
  const title = String(track.title)
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\s+-\s+.*$/, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const artistKey = track.artistId || String(track.artist || "").toLowerCase();
  return `${artistKey}:${title}`;
}

function minDefined(a, b) {
  if (a == null) return b ?? null;
  if (b == null) return a;
  return Math.min(a, b);
}

export function dedupePool(candidates) {
  const byTitle = new Map();
  for (const candidate of [...candidates].sort((a, b) => (b.rank || 0) - (a.rank || 0))) {
    const key = dedupeKey(candidate);
    const existing = byTitle.get(key);
    if (!existing) {
      byTitle.set(key, candidate);
      continue;
    }
    const keep = (candidate.rank || 0) > (existing.rank || 0) ? candidate : existing;
    const other = keep === candidate ? existing : candidate;
    keep.relatedRank = minDefined(keep.relatedRank, other.relatedRank);
    keep.topPosition = minDefined(keep.topPosition, other.topPosition);
    keep.artistFans = keep.artistFans || other.artistFans;
    keep.sameArtist = keep.sameArtist || other.sameArtist;
    keep.sources = [...new Set([...(keep.sources || []), ...(other.sources || [])])];
    keep.ytUrl = keep.ytUrl || other.ytUrl;
    keep.ytVideoId = keep.ytVideoId || other.ytVideoId;
    keep.ytUpNextRank = minDefined(keep.ytUpNextRank, other.ytUpNextRank);
    keep.spotifyUrl = keep.spotifyUrl || other.spotifyUrl;
    keep.isViral = keep.isViral || other.isViral;
    keep.viralRank = minDefined(keep.viralRank, other.viralRank);
    byTitle.set(key, keep);
  }
  return [...byTitle.values()];
}

function rawPriority(candidate) {
  if (candidate.sameArtist) {
    return candidate.topPosition ? 1.02 - candidate.topPosition * 0.03 : 0.9;
  }
  const related = 1 - Math.min((candidate.relatedRank || 1) - 1, MAX_RELATED) * 0.035;
  const position = 1 - Math.min((candidate.topPosition || 1) - 1, TOP_PER_RELATED) * 0.055;
  return related * 0.68 + position * 0.32;
}

// Bagi kandidat per artis, lalu ambil bergiliran supaya tiap gelombang
// tidak dipenuhi satu artis atau satu album.
export function arrangeWaves(candidates, waveSize) {
  const groups = new Map();
  for (const candidate of candidates) {
    const key = candidate.artistId ? String(candidate.artistId) : `unknown:${candidate.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(candidate);
  }

  const orderedGroups = [...groups.values()];
  for (const group of orderedGroups) {
    group.sort((a, b) => rawPriority(b) - rawPriority(a) || (b.rank || 0) - (a.rank || 0));
  }
  orderedGroups.sort((a, b) => rawPriority(b[0]) - rawPriority(a[0]));

  const ordered = [];
  let round = 0;
  while (ordered.length < candidates.length) {
    let added = false;
    for (const group of orderedGroups) {
      if (round < group.length) {
        ordered.push(group[round]);
        added = true;
        if (ordered.length >= candidates.length) break;
      }
    }
    if (!added) break;
    round += 1;
  }

  const waves = [];
  for (let index = 0; index < ordered.length; index += waveSize) {
    waves.push(ordered.slice(index, index + waveSize));
  }
  return waves.slice(0, MAX_WAVES);
}

async function buildBaseLab(seedId) {
  const { seed, artist, related } = await loadSeed(seedId);

  const [artistTop, albumTracks, relatedTops, ytUpNext, spotifyRecs, viralIndex] = await Promise.all([
    deezerSafe(`/artist/${seed.artistId}/top?limit=${SEED_TOP_LIMIT}`, { data: [] }, { ttl: 30 * 60 * 1000 }),
    deezerSafe(`/album/${seed.albumId}/tracks?limit=${ALBUM_TRACK_LIMIT}`, { data: [] }, { ttl: 60 * 60 * 1000 }),
    Promise.all(
      related.slice(0, MAX_RELATED).map((relatedArtist, index) =>
        deezerSafe(`/artist/${relatedArtist.id}/top?limit=${TOP_PER_RELATED}`, { data: [] }, { ttl: 30 * 60 * 1000 }).then(
          (response) => ({ response, relatedArtist, index }),
        ),
      ),
    ),
    getYoutubeUpNext(seed.title, seed.artist).catch(() => []),
    getSpotifyRecommendations(seed.title, seed.artist).catch(() => []),
    getViralTrackIndex().catch(() => ({ map: new Map(), list: [] })),
  ]);

  const pool = new Map();
  const add = (raw, extra = {}) => {
    if (!raw?.id || Number(raw.id) === Number(seedId)) return;
    if (!pool.has(raw.id)) {
      pool.set(raw.id, mapTrack(raw, extra));
    } else {
      const existing = pool.get(raw.id);
      if (extra.sources) {
        existing.sources = [...new Set([...(existing.sources || []), ...extra.sources])];
      }
      if (extra.ytUrl) existing.ytUrl = extra.ytUrl;
      if (extra.ytVideoId) existing.ytVideoId = extra.ytVideoId;
      if (extra.ytUpNextRank) existing.ytUpNextRank = extra.ytUpNextRank;
      if (extra.isViral) existing.isViral = true;
      if (extra.viralRank) existing.viralRank = extra.viralRank;
      if (extra.spotifyUrl) existing.spotifyUrl = extra.spotifyUrl;
    }
  };

  artistTop.data.forEach((raw, index) =>
    add(raw, {
      sameArtist: true,
      topPosition: index + 1,
      artistFans: artist?.nb_fan || null,
      sources: ["deezer"],
    }),
  );
  albumTracks.data.forEach((raw) =>
    add(raw, { sameArtist: true, artistFans: artist?.nb_fan || null, sources: ["deezer"] }),
  );
  for (const { response, relatedArtist, index } of relatedTops) {
    response.data.forEach((raw, position) =>
      add(raw, {
        relatedRank: index + 1,
        topPosition: position + 1,
        artistFans: relatedArtist.fans || null,
        sources: ["deezer"],
      }),
    );
  }

  // Korelasikan dengan YouTube Up-Next
  const normStr = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const ytTrack of ytUpNext) {
    let matched = false;
    const ytKey = `${normStr(ytTrack.artist)}:${normStr(ytTrack.title)}`;
    for (const cand of pool.values()) {
      const candKey = `${normStr(cand.artist)}:${normStr(cand.title)}`;
      if (candKey === ytKey || candKey.includes(normStr(ytTrack.title)) || ytKey.includes(normStr(cand.title))) {
        cand.sources = [...new Set([...(cand.sources || ["deezer"]), "youtube"])];
        cand.ytUrl = ytTrack.ytUrl;
        cand.ytVideoId = ytTrack.videoId;
        cand.ytUpNextRank = ytTrack.rank;
        matched = true;
        break;
      }
    }
    // Jika ada Up-Next YouTube yang belum ada di pool, ambil 4 teratas untuk di-enrich dari Deezer
    if (!matched && ytTrack.rank <= 4) {
      try {
        const query = `${ytTrack.title} ${ytTrack.artist}`.trim();
        const searchRes = await deezerSafe(`/search/track?q=${encodeURIComponent(query)}&limit=1`, { data: [] });
        const found = searchRes.data?.[0];
        if (found && !pool.has(found.id) && Number(found.id) !== Number(seedId)) {
          add(found, {
            sources: ["deezer", "youtube"],
            ytUrl: ytTrack.ytUrl,
            ytVideoId: ytTrack.videoId,
            ytUpNextRank: ytTrack.rank,
          });
        }
      } catch {}
    }
  }

  // Tandai trek yang viral di Reels / TikTok
  if (viralIndex?.map) {
    for (const cand of pool.values()) {
      const key = `${normStr(cand.artist)}:${normStr(cand.title)}`;
      const viralItem = viralIndex.map.get(key);
      if (viralItem) {
        cand.sources = [...new Set([...(cand.sources || ["deezer"]), "reels"])];
        cand.isViral = true;
        cand.viralRank = viralItem.viralRank;
      }
    }
  }

  // Integrasi Spotify
  for (const spTrack of spotifyRecs) {
    const spKey = `${normStr(spTrack.artist)}:${normStr(spTrack.title)}`;
    for (const cand of pool.values()) {
      const candKey = `${normStr(cand.artist)}:${normStr(cand.title)}`;
      if (candKey === spKey) {
        cand.sources = [...new Set([...(cand.sources || ["deezer"]), "spotify"])];
        cand.spotifyUrl = spTrack.spotifyUrl;
        break;
      }
    }
  }

  const deduped = dedupePool([...pool.values()]);
  const waves = arrangeWaves(deduped, WAVE_SIZE);

  return {
    seed,
    waves,
    meta: {
      poolCount: deduped.length,
      waveCount: waves.length,
      generatedAt: new Date().toISOString(),
      seedRelatedCount: related.length,
      sources: [
        "Deezer API (Katalog dasar, BPM, Gain, & Preview 30s)",
        "YouTube Music (Up-Next Session Chain)",
        "Instagram / TikTok (Viral Sound Index)",
        "Spotify (Catalog Match & Web Links)",
      ],
      activeProviders: {
        deezer: true,
        youtube: ytUpNext.length > 0,
        reels: Boolean(viralIndex?.list?.length),
        spotify: Boolean(process.env.SPOTIFY_CLIENT_ID),
      },
    },
  };
}

async function getBaseLab(seedId) {
  const key = String(seedId);
  const hit = labCache.get(key);
  if (hit && Date.now() < hit.expires) return hit.value;
  if (labInflight.has(key)) return labInflight.get(key);
  const promise = buildBaseLab(seedId)
    .then((value) => {
      labCache.set(key, { value, expires: Date.now() + LAB_TTL });
      return value;
    })
    .finally(() => labInflight.delete(key));
  labInflight.set(key, promise);
  return promise;
}

async function detailCandidates(rawCandidates) {
  const detailed = await mapLimit(rawCandidates, 5, async (candidate) => {
    const detail = await deezerSafe(`/track/${candidate.id}`, null, { ttl: 60 * 60 * 1000 });
    if (!detail) return candidate;
    return {
      ...candidate,
      title: detail.title || candidate.title,
      bpm: Number.isFinite(detail.bpm) && detail.bpm > 0 ? detail.bpm : candidate.bpm,
      gain: Number.isFinite(detail.gain) ? detail.gain : candidate.gain,
      year: yearFrom(detail.release_date) || candidate.year,
      duration: detail.duration || candidate.duration,
      rank: Number.isFinite(detail.rank) ? detail.rank : candidate.rank,
      preview: detail.preview || candidate.preview,
      cover: detail.album?.cover_medium || candidate.cover,
      coverBig: detail.album?.cover_big || detail.album?.cover_xl || candidate.coverBig,
      album: detail.album?.title || candidate.album,
      albumId: detail.album?.id || candidate.albumId,
      contributors: (detail.contributors || candidate.contributors || []).map((person) => ({
        id: person.id,
        name: person.name,
      })),
      deezerUrl: detail.link || candidate.deezerUrl,
      sources: candidate.sources || ["deezer"],
      ytUrl: candidate.ytUrl || null,
      ytVideoId: candidate.ytVideoId || null,
      ytUpNextRank: candidate.ytUpNextRank || null,
      spotifyUrl: candidate.spotifyUrl || getSpotifyUrl(detail.title || candidate.title, candidate.artist),
      isViral: Boolean(candidate.isViral),
      viralRank: candidate.viralRank || null,
    };
  });

  const albumIds = [...new Set(detailed.map((candidate) => candidate.albumId).filter(Boolean))].slice(0, 24);
  const albumInfo = new Map();
  await mapLimit(albumIds, 5, async (albumId) => {
    const album = await deezerSafe(`/album/${albumId}`, null, { ttl: 6 * 60 * 60 * 1000 });
    if (album) {
      albumInfo.set(albumId, {
        genres: album.genres?.data?.map((genre) => genre.name) || [],
        label: album.label || null,
        year: yearFrom(album.release_date),
      });
    }
  });

  return detailed.map((candidate) => {
    const info = albumInfo.get(candidate.albumId);
    return withFeatures({
      ...candidate,
      genres: normalizeGenres(info?.genres || []),
      label: info?.label || null,
      year: candidate.year || info?.year || null,
    });
  });
}

async function loadNeighbors(candidates, seed) {
  const neighborsByArtist = new Map();
  const neighborArtists = [...new Map(
    candidates
      .filter((candidate) => candidate.artistId && candidate.artistId !== seed.artistId)
      .map((candidate) => [candidate.artistId, candidate]),
  ).values()]
    .sort((a, b) => (a.relatedRank || 99) - (b.relatedRank || 99))
    .slice(0, MAX_NEIGHBOR_ARTISTS);

  await mapLimit(neighborArtists, 5, async (candidate) => {
    const response = await deezerSafe(
      `/artist/${candidate.artistId}/related?limit=20`,
      { data: [] },
      { ttl: 6 * 60 * 60 * 1000 },
    );
    neighborsByArtist.set(
      candidate.artistId,
      new Set(response.data.map((item) => item.id)),
    );
  });

  return neighborsByArtist;
}

function sanitizeLikes(input) {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, 30)
    .map((like) => {
      const bpm = toNumber(like?.bpm);
      const gain = toNumber(like?.gain);
      const year = toNumber(like?.year);
      const rank = toNumber(like?.rank);
      const duration = toNumber(like?.duration);
      const base = {
        id: toNumber(like?.id),
        artistId: toNumber(like?.artistId),
        title: String(like?.title || "").slice(0, 200),
        genres: normalizeGenres(Array.isArray(like?.genres) ? like.genres.slice(0, 8) : []),
        bpm,
        gain,
        year,
        rank,
        duration,
      };
      return { ...base, features: featuresOf(base) };
    })
    .filter((like) => like.id);
}

function sanitizeHiddenArtists(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const out = [];
  for (const value of input.slice(0, 50)) {
    const id = toNumber(value?.artistId ?? value);
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export async function getSeed(seedId) {
  const { seed } = await loadSeed(seedId);
  return seed;
}

export async function getLab(seedId, likes = [], wave = 0, options = {}) {
  const base = await getBaseLab(seedId);
  const waveCount = Math.max(1, base.waves.length);
  const requested = Number.isFinite(Number(wave)) ? Math.floor(Number(wave)) : 0;
  const safeWave = Math.max(0, Math.min(waveCount - 1, requested));
  const rawWave = base.waves[safeWave] || [];
  const candidates = await detailCandidates(rawWave);
  const neighborsByArtist = await loadNeighbors(candidates, base.seed);
  const cleanLikes = sanitizeLikes(likes);
  const cleanDislikes = sanitizeLikes(options.dislikes || []);
  const hiddenArtistIds = sanitizeHiddenArtists(options.hiddenArtistIds || []);
  const focusId = toNumber(options.focusId);
  const focusTrack = focusId
    ? candidates.find((candidate) => Number(candidate.id) === focusId) || null
    : null;
  const context = {
    seedRelatedIds: new Set(base.seed.related.map((artist) => artist.id)),
    seedNeighbors: new Set(base.seed.related.map((artist) => artist.id)),
    neighborsByArtist,
    seedFans: base.seed.artistFans,
    likes: cleanLikes,
    dislikes: cleanDislikes,
    hiddenArtistIds,
  };
  const methods = buildMethods(base.seed, candidates, context);
  const focus = focusTrack ? buildFocus(focusTrack, candidates, context) : null;
  return {
    seed: base.seed,
    candidates,
    methods,
    focus,
    meta: {
      ...base.meta,
      wave: safeWave,
      waveCount,
      candidateCount: candidates.length,
      likesUsed: cleanLikes.length,
      dislikesUsed: cleanDislikes.length,
      hiddenArtistsUsed: hiddenArtistIds.length,
      focusUsed: Boolean(focus),
    },
  };
}

export async function searchTracks(query) {
  const q = String(query || "").trim().slice(0, 120);
  if (!q) return [];
  const response = await deezer(
    `/search/track?q=${encodeURIComponent(q)}&limit=8&order=RANKING`,
    { ttl: 5 * 60 * 1000 },
  );
  return (response.data || []).map((track) => mapTrack(track));
}

export async function getChart(limit = 6) {
  const response = await deezerSafe(
    `/chart/0/tracks?limit=${Math.max(1, Math.min(12, limit))}`,
    { data: [] },
    { ttl: 30 * 60 * 1000 },
  );
  return (response.data || []).map((track) => mapTrack(track));
}
