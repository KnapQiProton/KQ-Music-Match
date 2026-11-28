const ADJACENCY = {
  pop: ["rock", "dance", "r&b", "indie", "latin", "folk", "country", "electro", "rap/hip hop"],
  rock: ["pop", "indie", "alternative", "metal", "folk", "country", "blues"],
  "rap/hip hop": ["r&b", "dance", "soul & funk", "pop", "reggae", "latin"],
  dance: ["electro", "pop", "r&b", "rap/hip hop", "house", "techno", "funk"],
  electro: ["dance", "pop", "rap/hip hop", "indie", "synth-pop", "funk", "house", "techno"],
  "soul & funk": ["r&b", "jazz", "blues", "disco", "rap/hip hop", "dance", "funk"],
  alternative: ["rock", "indie", "metal", "pop", "folk", "electro"],
  indie: ["alternative", "rock", "pop", "folk", "electro"],
  metal: ["rock", "alternative", "hard rock"],
  jazz: ["blues", "soul & funk", "classical", "folk"],
  classical: ["jazz", "soundtrack", "folk"],
  reggae: ["latin", "rap/hip hop", "world", "dance"],
  latin: ["pop", "dance", "reggae", "world", "folk"],
  folk: ["country", "rock", "indie", "world", "blues"],
  country: ["folk", "rock", "pop", "blues"],
  soundtrack: ["classical", "films/games", "ambient", "anime"],
  world: ["folk", "latin", "reggae", "jazz"],
  "films/games": ["soundtrack", "classical", "ambient", "anime"],
  anime: ["pop", "rock", "soundtrack", "films/games"],
  kids: ["pop", "soundtrack"],
  blues: ["soul & funk", "jazz", "rock", "folk", "country"],
  "r&b": ["soul & funk", "rap/hip hop", "pop", "dance", "jazz"],
  funk: ["soul & funk", "disco", "dance", "electro"],
  disco: ["funk", "soul & funk", "dance", "pop"],
  house: ["dance", "electro", "techno"],
  techno: ["dance", "electro", "house"],
  "synth-pop": ["pop", "electro", "indie", "new wave"],
  "new wave": ["synth-pop", "rock", "indie"],
  ambient: ["soundtrack", "classical", "films/games"],
  "hard rock": ["metal", "rock"],
};

const ALIASES = {
  "electro pop": "electro",
  "electro rock": "electro",
  "electro house": "electro",
  "electro hop": "electro",
  "international pop": "pop",
  "indie pop": "indie",
  "pop rock": "rock",
  "dance pop": "dance",
  "synth pop": "synth-pop",
  "synthpop": "synth-pop",
  "hip hop": "rap/hip hop",
  "rap": "rap/hip hop",
  "rhythm and blues": "r&b",
  "contemporary r&b": "r&b",
  "soul": "soul & funk",
  "funk": "soul & funk",
  "heavy metal": "metal",
  "alternative rock": "alternative",
  "indie rock": "indie",
  "folk rock": "folk",
  "country pop": "country",
  "latin pop": "latin",
  "reggaeton": "latin",
  "edm": "dance",
  "electronic": "electro",
  "electronica": "electro",
  "film scores": "films/games",
  "video game": "films/games",
  "video games": "films/games",
  "hard rock": "hard rock",
};

const CANONICAL = new Set([
  "pop",
  "rock",
  "rap/hip hop",
  "dance",
  "electro",
  "soul & funk",
  "alternative",
  "indie",
  "metal",
  "jazz",
  "classical",
  "reggae",
  "latin",
  "folk",
  "country",
  "soundtrack",
  "world",
  "films/games",
  "anime",
  "kids",
  "blues",
  "r&b",
  "funk",
  "disco",
  "house",
  "techno",
  "synth-pop",
  "new wave",
  "ambient",
  "hard rock",
]);

function canonicalPart(part) {
  const cleaned = String(part || "").trim().toLowerCase();
  if (!cleaned) return null;
  return ALIASES[cleaned] || cleaned;
}

export function normalizeGenre(name) {
  return canonicalPart(name);
}

export function normalizeGenres(list) {
  const out = new Set();
  for (const raw of list || []) {
    const lower = String(raw || "").trim().toLowerCase();
    if (!lower) continue;
    if (lower === "rap/hip hop" || lower === "soul & funk") {
      out.add(lower);
      continue;
    }
    const parts = lower.split("/").map((part) => part.trim()).filter(Boolean);
    for (const part of parts) {
      const canonical = canonicalPart(part);
      if (canonical) out.add(canonical);
    }
  }
  return [...out];
}

function neighborsOf(genre) {
  return ADJACENCY[genre] || [];
}

export function genrePairScore(a, b) {
  if (!a || !b) return null;
  if (a === b) return 1;
  const direct = neighborsOf(a);
  if (direct.includes(b)) return 0.72;
  for (const next of direct) {
    if (neighborsOf(next).includes(b)) return 0.34;
  }
  return 0.06;
}

export function genreSimilarity(genresA, genresB) {
  const a = normalizeGenres(genresA);
  const b = normalizeGenres(genresB);
  if (a.length === 0 || b.length === 0) return null;
  let best = 0;
  for (const left of a) {
    for (const right of b) {
      best = Math.max(best, genrePairScore(left, right) ?? 0);
    }
  }
  return best;
}

export function jaccard(genresA, genresB) {
  const a = new Set(normalizeGenres(genresA));
  const b = new Set(normalizeGenres(genresB));
  if (a.size === 0 || b.size === 0) return null;
  let intersection = 0;
  for (const item of a) if (b.has(item)) intersection += 1;
  const union = a.size + b.size - intersection;
  return union === 0 ? null : intersection / union;
}

export function genreDistance(genresA, genresB) {
  const score = genreSimilarity(genresA, genresB);
  return score == null ? 0.45 : 1 - score;
}

export { CANONICAL };
