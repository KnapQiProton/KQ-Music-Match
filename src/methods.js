import { genreSimilarity, jaccard, normalizeGenres } from "./genres.js";

export const METHOD_META = [
  {
    id: "sonic",
    order: 1,
    name: "Profil Sonik",
    short: "Tempo, energi, era, genre",
    color: "var(--method-sonic)",
    description:
      "Membandingkan tempo, kekerasan sinyal, era, popularitas, dan genre. Ini pendekatan paling mirip dengan audio features ala platform, tapi fiturnya dibaca dari metadata Deezer, bukan dari gelombang audio.",
    blind: "Lirik, mood, dan konteks pendengar.",
    formula: "0.75 x kemiripan fitur + 0.25 x kedekatan genre",
  },
  {
    id: "graph",
    order: 2,
    name: "Jejak Kolaborasi",
    short: "Graph artis dan kolaborator",
    color: "var(--method-graph)",
    description:
      "Membaca graph artis: siapa bertetangga dengan siapa dan siapa ikut di track yang sama. Dekat di graph biasanya berarti dekat di skena.",
    blind: "Kemiripan bunyi kalau dua artis tidak pernah bersinggungan.",
    formula: "0.55 x kedekatan graph + 0.20 x kolaborator + 0.15 x artis sama + 0.10 x skala audiens",
  },
  {
    id: "colisten",
    order: 3,
    name: "Penonton Sama",
    short: "Irisan fans also like",
    color: "var(--method-colisten)",
    description:
      "Menghitung irisan daftar artis terkait dua artis dengan Jaccard. Kalau banyak tetangga artisnya sama, audiensnya kemungkinan besar juga tumpang tindih. Ini sinyal collaborative filtering yang paling murah.",
    blind: "Kedekatan bunyi, dan artis yang belum punya daftar terkait.",
    formula: "0.75 x irisan tetangga (Jaccard) + 0.15 x tetangga langsung + 0.10 x skala audiens",
  },
  {
    id: "era",
    order: 4,
    name: "Linimasa",
    short: "Tahun rilis, label, genre",
    color: "var(--method-era)",
    description:
      "Mengutamakan kedekatan tahun rilis, label, dan genre. Cocok untuk memburu satu era atau satu rumah rekaman, bukan sekadar satu suasana.",
    blind: "Lagu baru yang bunyinya mirip tapi keluar jauh setelah era seed.",
    formula: "0.55 x kedekatan tahun + 0.25 x genre + 0.20 x label sama",
  },
  {
    id: "momentum",
    order: 5,
    name: "Momentum",
    short: "Rank, posisi, kebaruan",
    color: "var(--method-momentum)",
    description:
      "Mengutamakan yang sedang diputar: rank Deezer, posisi di daftar teratas artis, dan kebaruan rilis. Ini sisi engagement, seperti chart dan rekomendasi berbasis popularitas.",
    blind: "Kemiripan dengan seed. Metode ini hanya membaca lingkaran kandidatnya.",
    formula: "0.55 x rank + 0.25 x posisi teratas + 0.20 x kebaruan",
  },
  {
    id: "wild",
    order: 6,
    name: "Liar",
    short: "Keluar dari lingkaran dekat",
    color: "var(--method-wild)",
    description:
      "Sengaja mencari yang tidak terlalu dekat: tetangga jauh, genre bersebelahan, tapi tetap punya kualitas. Dibuat untuk memecah loop rekomendasi yang itu-itu saja.",
    blind: "Kedekatan yang aman. Hasilnya memang bisa terasa aneh.",
    formula: "0.38 x jarak + 0.32 x genre bersebelahan + 0.22 x kualitas + 0.08 x deep cut",
  },
  {
    id: "taste",
    order: 7,
    name: "Selera Kamu",
    short: "Rata-rata lagu yang disimpan",
    color: "var(--method-taste)",
    description:
      "Menghitung pusat dari lagu-lagu yang kamu simpan di browser ini, lalu mencari kandidat yang paling dekat dengan pusat itu. Tidak ada akun, tidak ada profil di server.",
    blind: "Selera yang berubah cepat, dan lagu yang belum pernah kamu simpan.",
    formula: "0.80 x kedekatan ke pusat selera + 0.20 x artis yang sudah disimpan",
  },
];

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const round = (value) => Math.round(value * 100);

function weightedSimilarity(a, b, weights) {
  let sum = 0;
  let total = 0;
  for (const [key, weight] of Object.entries(weights)) {
    const left = a?.[key];
    const right = b?.[key];
    if (left == null || right == null) continue;
    sum += weight * (1 - Math.abs(left - right));
    total += weight;
  }
  return total > 0 ? sum / total : null;
}

function bpmGap(a, b) {
  if (!a || !b) return null;
  const direct = Math.abs(a - b);
  const half = Math.abs(a - b * 2);
  const double = Math.abs(a * 2 - b);
  return Math.min(direct, half, double);
}

// Tempo 90 dan 180 BPM masih satu denyut. Jarak langsung saja akan
// menghukum pasangan yang sebenarnya cocok secara musikal.
function sonicNumeric(seed, candidate) {
  let sum = 0;
  let total = 0;
  const tempoGap = bpmGap(seed.bpm, candidate.bpm);
  if (tempoGap != null) {
    sum += 0.38 * clamp01(1 - tempoGap / 55);
    total += 0.38;
  }
  const weights = { loud: 0.22, year: 0.16, pop: 0.12, dur: 0.12 };
  for (const [key, weight] of Object.entries(weights)) {
    const left = seed.features?.[key];
    const right = candidate.features?.[key];
    if (left == null || right == null) continue;
    sum += weight * (1 - Math.abs(left - right));
    total += weight;
  }
  return total > 0 ? sum / total : null;
}

function fanSimilarity(seedFans, candidateFans) {
  if (!seedFans || !candidateFans) return 0.5;
  const diff = Math.abs(Math.log10(seedFans + 1) - Math.log10(candidateFans + 1));
  return clamp01(1 - diff / 3);
}

function rankLabel(rank) {
  if (!Number.isFinite(rank)) return "tidak tersedia";
  if (rank >= 1_000_000) return `${(rank / 1_000_000).toFixed(1)} jt`;
  if (rank >= 1_000) return `${Math.round(rank / 1_000)}k`;
  return String(rank);
}

function formatYear(year) {
  return Number.isFinite(year) ? String(year) : "tahun tidak diketahui";
}

function genreName(genres) {
  return genres?.[0] || null;
}

function sortResults(results) {
  const sorted = results
    .filter((item) => item && Number.isFinite(item.score))
    .sort((a, b) => b.score - a.score || b.rankValue - a.rankValue);
  const picked = [];
  const overflow = [];
  const perArtist = new Map();
  for (const item of sorted) {
    const count = perArtist.get(item.artistId) || 0;
    if (count < 2) {
      perArtist.set(item.artistId, count + 1);
      picked.push(item);
    } else {
      overflow.push(item);
    }
    if (picked.length >= 12) break;
  }
  if (picked.length < 12) {
    for (const item of overflow) {
      picked.push(item);
      if (picked.length >= 12) break;
    }
  }
  return picked.slice(0, 12);
}

function featureSim(seed, candidate, key) {
  const left = seed?.features?.[key];
  const right = candidate?.features?.[key];
  if (left == null || right == null) return null;
  return clamp01(1 - Math.abs(left - right));
}

function makeParts(entries) {
  return entries
    .filter((entry) => entry && Number.isFinite(entry.value))
    .map((entry) => ({
      key: entry.key,
      value: Math.max(0, Math.min(100, Math.round(clamp01(entry.value) * 100))),
    }));
}

function baseResult(candidate, score, reason, note = null, parts = null) {
  return {
    trackId: candidate.id,
    artistId: candidate.artistId,
    score: Math.max(0, Math.min(100, Math.round(score * 100))),
    reason,
    note,
    parts: parts || [],
    rankValue: candidate.rank || 0,
  };
}

function scoreSonic(seed, candidates) {
  const results = [];
  for (const candidate of candidates) {
    const numeric = sonicNumeric(seed, candidate);
    const exact = jaccard(seed.genres, candidate.genres);
    const adjacent = genreSimilarity(seed.genres, candidate.genres);
    const genreScore =
      exact == null && adjacent == null
        ? null
        : (exact ?? 0.35) * 0.55 + (adjacent ?? 0.45) * 0.45;
    let score = numeric == null ? 0.5 : numeric;
    // Jika data BPM tidak ada, perkuat porsi genre agar tidak bias durasi
    const genreWeight = seed.bpm == null || candidate.bpm == null ? 0.45 : 0.25;
    const numericWeight = 1 - genreWeight;
    if (genreScore != null) score = score * numericWeight + genreScore * genreWeight;
    if (candidate.artistId === seed.artistId) score *= 0.94;

    const directBpmGap =
      seed.bpm && candidate.bpm ? Math.abs(seed.bpm - candidate.bpm) : null;
    const octaveBpmGap = bpmGap(seed.bpm, candidate.bpm);
    const tempoSim = octaveBpmGap == null ? null : clamp01(1 - octaveBpmGap / 55);
    const gainGap =
      Number.isFinite(seed.gain) && Number.isFinite(candidate.gain)
        ? Math.abs(seed.gain - candidate.gain)
        : null;
    const yearGap =
      seed.year && candidate.year ? Math.abs(seed.year - candidate.year) : null;
    let reason;
    if (octaveBpmGap != null && octaveBpmGap <= 8) {
      reason =
        directBpmGap != null && directBpmGap <= 8
          ? `Tempo ${Math.round(seed.bpm)} dan ${Math.round(candidate.bpm)} BPM berdekatan.`
          : `Tempo ${Math.round(seed.bpm)} dan ${Math.round(candidate.bpm)} BPM masih satu denyut (setengah atau dua kali).`;
    } else if (gainGap != null && gainGap <= 2) {
      reason = `Energi sinyal ${seed.gain.toFixed(1)} dan ${candidate.gain.toFixed(1)} dB mirip.`;
    } else if (exact != null && exact > 0) {
      reason = `Sama-sama ${genreName(candidate.genres) || "satu genre"} di metadata Deezer.`;
    } else if (genreScore != null && genreScore >= 0.7) {
      reason = `Genre ${genreName(candidate.genres) || "yang sama"} masih satu rumpun dengan ${genreName(seed.genres) || "seed"}.`;
    } else if (yearGap != null && yearGap <= 5) {
      reason = `Rilis ${candidate.year}, ${yearGap} tahun dari ${seed.year}.`;
    } else {
      reason = "Kombinasi tempo, era, dan popularitas paling dekat di kandidat ini.";
    }
    const note =
      seed.bpm == null || candidate.bpm == null
        ? "Sebagian data BPM tidak tersedia, skor diturunkan dari fitur lain."
        : null;
    const parts = makeParts([
      { key: "tempo", value: tempoSim },
      { key: "loudness", value: featureSim(seed, candidate, "loud") },
      { key: "year", value: featureSim(seed, candidate, "year") },
      { key: "popularity", value: featureSim(seed, candidate, "pop") },
      { key: "duration", value: featureSim(seed, candidate, "dur") },
      { key: "genre", value: genreScore },
    ]);
    results.push(baseResult(candidate, score, reason, note, parts));
  }
  return sortResults(results);
}

function scoreGraph(seed, candidates, context) {
  const results = [];
  const relatedIds = context.seedRelatedIds || new Set();
  for (const candidate of candidates) {
    const sameArtist = candidate.artistId === seed.artistId;
    const affinity = sameArtist
      ? 1
      : candidate.relatedRank
        ? Math.max(0.28, 1 - (candidate.relatedRank - 1) * 0.09)
        : 0;
    const collaborator = (candidate.contributors || []).find(
      (person) =>
        person.id !== candidate.artistId &&
        (person.id === seed.artistId || relatedIds.has(person.id)),
    );
    const collab = collaborator ? 1 : 0;
    const fans = fanSimilarity(context.seedFans, candidate.artistFans);
    const ytAffinity = candidate.ytUpNextRank
      ? Math.max(0.35, 1 - (candidate.ytUpNextRank - 1) * 0.05)
      : 0;
    const score =
      (candidate.ytUpNextRank ? affinity * 0.45 + ytAffinity * 0.2 : affinity * 0.55) +
      (sameArtist ? 0.15 : 0) +
      collab * 0.2 +
      fans * 0.1;
    let reason;
    if (collaborator) {
      reason =
        collaborator.id === seed.artistId
          ? `${seed.artist} sendiri ikut di track ini.`
          : `${collaborator.name} ikut di track ini dan masih satu lingkaran dengan ${seed.artist}.`;
    } else if (candidate.ytUpNextRank && candidate.ytUpNextRank <= 10) {
      reason = `Muncul di urutan #${candidate.ytUpNextRank} rekomendasi Up-Next YouTube Music untuk ${seed.artist}.`;
    } else if (sameArtist) {
      reason = `Masih dari ${seed.artist}. Jalur aman, tapi bukan penemuan baru.`;
    } else if (candidate.relatedRank) {
      reason = `${candidate.artist} ada di urutan ${candidate.relatedRank} artis terkait ${seed.artist} di Deezer.`;
    } else {
      reason = `Audiens ${candidate.artist} punya skala yang mirip dengan ${seed.artist}.`;
    }
    const parts = makeParts([
      { key: "graph", value: affinity },
      { key: "collaborator", value: collab },
      { key: "sameArtist", value: sameArtist ? 1 : 0 },
      { key: "audience", value: fans },
      { key: "upNext", value: candidate.ytUpNextRank ? ytAffinity : null },
    ]);
    results.push(baseResult(candidate, score, reason, null, parts));
  }
  return sortResults(results);
}

function scoreColisten(seed, candidates, context) {
  const seedNeighbors = context.seedNeighbors;
  if (seedNeighbors.size === 0) return [];
  const results = [];
  for (const candidate of candidates) {
    if (candidate.artistId === seed.artistId) continue;
    const neighbors = context.neighborsByArtist?.get(candidate.artistId);
    if (!neighbors) continue;
    let intersection = 0;
    for (const id of neighbors) if (seedNeighbors.has(id)) intersection += 1;
    const union = seedNeighbors.size + neighbors.size - intersection;
    const overlap = union > 0 ? intersection / union : 0;
    const direct = candidate.relatedRank ? 1 : 0;
    const fans = fanSimilarity(context.seedFans, candidate.artistFans);
    const score = overlap * 0.75 + direct * 0.15 + fans * 0.1;
    let reason;
    if (intersection > 0) {
      reason = `${intersection} dari ${seedNeighbors.size} tetangga artisnya sama dengan ${seed.artist}.`;
    } else if (direct) {
      reason = `Bertetangga langsung, tapi audiensnya hampir tidak beririsan.`;
    } else {
      reason = "Irisan audiensnya tipis. Metode ini belum menemukan banyak kesamaan.";
    }
    const parts = makeParts([
      { key: "jaccard", value: overlap },
      { key: "directNeighbor", value: direct },
      { key: "audience", value: fans },
    ]);
    results.push(baseResult(candidate, score, reason, null, parts));
  }
  return sortResults(results);
}

function scoreEra(seed, candidates) {
  const results = [];
  for (const candidate of candidates) {
    const yearGap =
      seed.year && candidate.year ? Math.abs(seed.year - candidate.year) : null;
    const yearSim =
      yearGap == null ? 0.45 : Math.exp(-(yearGap * yearGap) / (2 * 5 * 5));
    const labelSame =
      seed.label &&
      candidate.label &&
      seed.label.trim().toLowerCase() === candidate.label.trim().toLowerCase();
    const genre = genreSimilarity(seed.genres, candidate.genres);
    const score = yearSim * 0.55 + (labelSame ? 0.2 : 0) + (genre ?? 0.45) * 0.25;
    let reason;
    if (labelSame) {
      reason = `Satu label (${candidate.label}) dan rilis ${formatYear(candidate.year)}.`;
    } else if (yearGap != null && yearGap <= 2) {
      reason = `Rilis ${candidate.year}, cuma ${yearGap} tahun dari ${seed.year}.`;
    } else if (yearGap != null) {
      reason = `Rilis ${candidate.year}, ${yearGap} tahun dari ${seed.year}, genre masih dekat.`;
    } else {
      reason = "Tahun rilis tidak lengkap, skor diturunkan dari genre dan label.";
    }
    const parts = makeParts([
      { key: "year", value: yearSim },
      { key: "label", value: labelSame ? 1 : 0 },
      { key: "genre", value: genre },
    ]);
    results.push(baseResult(candidate, score, reason, null, parts));
  }
  return sortResults(results);
}

function scoreMomentum(seed, candidates) {
  const results = [];
  const currentYear = new Date().getFullYear();
  for (const candidate of candidates) {
    const popularity = candidate.features.pop ?? 0.5;
    const topPosition = candidate.topPosition
      ? Math.max(0.46, 1 - Math.min(candidate.topPosition - 1, 3) * 0.18)
      : 0.35;
    const recency = candidate.year ? clamp01(1 - (currentYear - candidate.year) / 18) : 0.4;
    const viralBoost = candidate.isViral ? 0.3 : 0;
    const score = candidate.isViral
      ? popularity * 0.4 + topPosition * 0.2 + recency * 0.15 + viralBoost
      : popularity * 0.55 + topPosition * 0.25 + recency * 0.2;
    let reason;
    if (candidate.isViral) {
      reason = `Sedang tren di Instagram Reels / video pendek (posisi #${candidate.viralRank || 1} di chart viral).`;
    } else if (candidate.topPosition) {
      reason = `Rank Deezer ${rankLabel(candidate.rank)}, posisi ${candidate.topPosition} di daftar teratas ${candidate.artist}.`;
    } else if (Number.isFinite(candidate.rank)) {
      reason = `Rank Deezer ${rankLabel(candidate.rank)} dan rilis ${formatYear(candidate.year)}.`;
    } else {
      reason = "Data popularitas terbatas, skor diturunkan dari kebaruan rilis.";
    }
    const parts = makeParts([
      { key: "popularity", value: popularity },
      { key: "topPosition", value: topPosition },
      { key: "recency", value: recency },
      { key: "viral", value: candidate.isViral ? 1 : null },
    ]);
    results.push(baseResult(candidate, score, reason, null, parts));
  }
  return sortResults(results);
}

function scoreWild(seed, candidates) {
  const results = [];
  for (const candidate of candidates) {
    const sameArtist = candidate.artistId === seed.artistId;
    const distance = sameArtist
      ? 0.15
      : candidate.relatedRank
        ? 0.38 + (candidate.relatedRank - 1) * 0.03
        : 0.92;
    const adjacency = genreSimilarity(seed.genres, candidate.genres) ?? 0.45;
    const quality = candidate.features.pop ?? 0.5;
    const deepCut = !candidate.topPosition || candidate.topPosition > 2 ? 1 : 0.4;
    let score = distance * 0.38 + adjacency * 0.32 + quality * 0.22 + deepCut * 0.08;
    if (sameArtist) score *= 0.45;
    let reason;
    if (sameArtist) {
      reason = `Deep cut dari ${seed.artist}, bukan single yang biasa muncul di radio.`;
    } else if (candidate.relatedRank && candidate.relatedRank > 4) {
      reason = `Bukan tetangga terdekat (urutan ${candidate.relatedRank}), tapi genre ${genreName(candidate.genres) || "nya"} masih bersebelahan.`;
    } else if (!candidate.relatedRank) {
      reason = `Di luar lingkaran langsung, tapi masih nyambung lewat ${genreName(candidate.genres) || "genre yang berdekatan"}.`;
    } else {
      reason = "Sedikit keluar dari lingkaran dekat, dengan genre yang masih bisa nyambung.";
    }
    const parts = makeParts([
      { key: "distance", value: distance },
      { key: "adjacency", value: adjacency },
      { key: "quality", value: quality },
      { key: "deepCut", value: deepCut },
    ]);
    results.push(baseResult(candidate, score, reason, null, parts));
  }
  return sortResults(results);
}

function genreVector(genres) {
  const vector = new Map();
  for (const genre of normalizeGenres(genres)) {
    vector.set(genre, (vector.get(genre) || 0) + 1);
  }
  return vector;
}

function cosineMaps(a, b) {
  if (a.size === 0 || b.size === 0) return null;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const value of a.values()) normA += value * value;
  for (const value of b.values()) normB += value * value;
  for (const [key, value] of a) {
    if (b.has(key)) dot += value * b.get(key);
  }
  if (normA === 0 || normB === 0) return null;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function scoreTaste(seed, candidates, context) {
  const likes = context.likes || [];
  if (likes.length < 2) return [];
  const keys = ["tempo", "loud", "year", "pop", "dur"];
  const centroid = {};
  for (const key of keys) {
    const values = likes.map((like) => like.features?.[key]).filter((value) => value != null);
    centroid[key] = values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null;
  }
  const genreCounts = new Map();
  for (const like of likes) {
    for (const genre of normalizeGenres(like.genres)) {
      genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1);
    }
  }
  const topGenre = [...genreCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const likedArtistIds = new Set(likes.map((like) => Number(like.artistId)).filter(Boolean));
  const weights = { tempo: 0.32, loud: 0.2, year: 0.18, pop: 0.16, dur: 0.14 };
  const dislikes = context.dislikes || [];
  const dislikedArtistIds = new Set(dislikes.map((item) => Number(item.artistId)).filter(Boolean));
  let dislikeCentroid = null;
  if (dislikes.length) {
    dislikeCentroid = {};
    for (const key of keys) {
      const values = dislikes.map((item) => item.features?.[key]).filter((value) => value != null);
      dislikeCentroid[key] = values.length
        ? values.reduce((sum, value) => sum + value, 0) / values.length
        : null;
    }
  }
  const results = [];
  for (const candidate of candidates) {
    const numeric = weightedSimilarity(centroid, candidate.features, weights);
    const genreCos = cosineMaps(genreCounts, genreVector(candidate.genres));
    const genreAdj = genreSimilarity([...genreCounts.keys()], candidate.genres);
    const genreFit =
      genreCos != null
        ? genreCos * 0.7 + (genreAdj ?? 0) * 0.3
        : genreAdj;
    const fit =
      numeric == null
        ? 0.5
        : genreFit == null
          ? numeric
          : numeric * 0.7 + genreFit * 0.3;
    const artistAffinity = likedArtistIds.has(candidate.artistId) ? 1 : 0;
    let score = fit * 0.8 + artistAffinity * 0.2;
    const dislikeFit = dislikeCentroid
      ? weightedSimilarity(dislikeCentroid, candidate.features, weights)
      : null;
    if (dislikeFit != null) score *= 1 - 0.3 * clamp01(dislikeFit);
    if (!artistAffinity && dislikedArtistIds.has(candidate.artistId)) score *= 0.85;
    let reason;
    if (artistAffinity) {
      reason = `Artis yang sudah kamu simpan, ditambah kedekatan fitur dengan ${likes.length} lagu lain.`;
    } else if (topGenre) {
      reason = `Dekat dengan rata-rata ${likes.length} lagu yang kamu simpan, terutama di rumpun ${topGenre}.`;
    } else {
      reason = `Dekat dengan rata-rata ${likes.length} lagu yang kamu simpan.`;
    }
    const parts = makeParts([
      { key: "tasteFit", value: numeric },
      { key: "genreFit", value: genreFit },
      { key: "likedArtist", value: artistAffinity },
      { key: "awayFromDislikes", value: dislikeFit == null ? null : 1 - clamp01(dislikeFit) },
    ]);
    results.push(baseResult(candidate, score, reason, null, parts));
  }
  return sortResults(results);
}

function dislikedIdsOf(context) {
  return new Set((context.dislikes || []).map((item) => Number(item?.id)).filter(Boolean));
}

function hiddenArtistsOf(context) {
  return new Set((context.hiddenArtistIds || []).map((id) => Number(id)).filter(Boolean));
}

function visibleCandidates(candidates, context) {
  const dislikedIds = dislikedIdsOf(context);
  const hiddenArtists = hiddenArtistsOf(context);
  if (!dislikedIds.size && !hiddenArtists.size) return candidates;
  return candidates.filter(
    (candidate) =>
      !dislikedIds.has(Number(candidate.id)) && !hiddenArtists.has(Number(candidate.artistId)),
  );
}

// Ranking "lebih seperti ini": kandidat di gelombang yang sama diurutkan
// ulang menurut kemiripannya ke satu lagu fokus, tanpa mengganti seed.
export function buildFocus(focusTrack, candidates, context = {}) {
  if (!focusTrack) return null;
  const visible = visibleCandidates(candidates, context).filter(
    (candidate) => Number(candidate.id) !== Number(focusTrack.id),
  );
  const results = [];
  for (const candidate of visible) {
    const numeric = sonicNumeric(focusTrack, candidate);
    const exact = jaccard(focusTrack.genres, candidate.genres);
    const adjacent = genreSimilarity(focusTrack.genres, candidate.genres);
    const genreScore =
      exact == null && adjacent == null
        ? null
        : (exact ?? 0.35) * 0.55 + (adjacent ?? 0.45) * 0.45;
    const sameArtist = candidate.artistId === focusTrack.artistId;
    const affinity = sameArtist
      ? 1
      : candidate.relatedRank
        ? Math.max(0.3, 1 - (candidate.relatedRank - 1) * 0.09)
        : 0.15;
    const parts = makeParts([
      { key: "tasteFit", value: numeric },
      { key: "genreFit", value: genreScore },
      { key: "sameArtist", value: sameArtist ? 1 : 0 },
      { key: "graph", value: affinity },
    ]);
    let score = (numeric == null ? 0.5 : numeric) * 0.55;
    score += (genreScore ?? 0.45) * 0.25 + affinity * 0.2;
    const reason = sameArtist
      ? `Artis yang sama dengan fokus, dan fiturnya dekat.`
      : `Paling mirip dengan lagu fokus "${focusTrack.title}" oleh ${focusTrack.artist}.`;
    results.push(baseResult(candidate, score, reason, null, parts));
  }
  return {
    trackId: focusTrack.id,
    title: focusTrack.title,
    artist: focusTrack.artist,
    results: sortResults(results),
  };
}

export function buildMethods(seed, candidates, context = {}) {
  const likes = context.likes || [];
  const seedNeighbors = context.seedNeighbors || new Set();
  const visible = visibleCandidates(candidates, context);
  const hasNeighbors = seedNeighbors.size > 0;
  const available = {
    sonic: true,
    graph: true,
    colisten: hasNeighbors,
    era: true,
    momentum: true,
    wild: true,
    taste: likes.length >= 2,
  };
  const scorers = {
    sonic: () => scoreSonic(seed, visible),
    graph: () => scoreGraph(seed, visible, context),
    colisten: () => scoreColisten(seed, visible, context),
    era: () => scoreEra(seed, visible),
    momentum: () => scoreMomentum(seed, visible),
    wild: () => scoreWild(seed, visible),
    taste: () => scoreTaste(seed, visible, context),
  };
  return METHOD_META.map((meta) => {
    const isAvailable = available[meta.id];
    const results = isAvailable ? scorers[meta.id]() : [];
    let note = null;
    if (meta.id === "colisten" && !hasNeighbors) {
      note = "Deezer tidak memberi daftar artis terkait untuk seed ini.";
    }
    if (meta.id === "taste" && likes.length < 2) {
      note = "Simpan minimal dua lagu untuk membuka metode ini.";
    }
    return {
      ...meta,
      available: isAvailable,
      note,
      results,
    };
  });
}
