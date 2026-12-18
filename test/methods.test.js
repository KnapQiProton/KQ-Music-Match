import test from "node:test";
import assert from "node:assert/strict";
import { buildFocus, buildMethods } from "../src/methods.js";
import { arrangeWaves, dedupePool } from "../src/lab.js";

const baseFeatures = { tempo: 0.5, loud: 0.64, year: 0.92, pop: 0.9, dur: 0.39 };

function track(overrides = {}) {
  return {
    id: 2,
    title: "Track",
    artist: "Artist",
    artistId: 2,
    album: "Album",
    year: 2020,
    bpm: 90,
    gain: -8,
    rank: 900000,
    duration: 200,
    genres: ["pop"],
    contributors: [],
    relatedRank: null,
    topPosition: null,
    artistFans: 100000,
    features: { ...baseFeatures },
    ...overrides,
  };
}

const seed = track({ id: 1, artistId: 1, artist: "Seed Artist", title: "Seed Song" });

function context(overrides = {}) {
  return {
    seedRelatedIds: new Set([10, 11, 12, 13]),
    seedNeighbors: new Set([10, 11, 12, 13]),
    neighborsByArtist: new Map(),
    seedFans: 100000,
    likes: [],
    dislikes: [],
    hiddenArtistIds: [],
    ...overrides,
  };
}

function methodOf(methods, id) {
  return methods.find((m) => m.id === id);
}

test("Profil Sonik mengenali BPM oktaf sebagai satu denyut", () => {
  const octave = track({ id: 3, bpm: 180 });
  const far = track({ id: 4, bpm: 140, gain: -20, year: 1980 });
  const methods = buildMethods(seed, [far, octave], context());
  const sonic = methodOf(methods, "sonic");
  assert.equal(sonic.results[0].trackId, 3);
  assert.match(sonic.results[0].reason, /satu denyut/);
  assert.ok(sonic.results[0].score >= 80, `score=${sonic.results[0].score}`);
  const keys = sonic.results[0].parts.map((p) => p.key);
  assert.ok(keys.includes("tempo") && keys.includes("genre"));
});

test("Penonton Sama memakai irisan Jaccard", () => {
  const candidate = track({ id: 5, artistId: 7, relatedRank: 1 });
  const neighbors = new Map([[7, new Set([10, 11, 20, 21])]]);
  const colisten = methodOf(buildMethods(seed, [candidate], context({ neighborsByArtist: neighbors })), "colisten");
  assert.equal(colisten.results.length, 1);
  const jaccard = colisten.results[0].parts.find((p) => p.key === "jaccard");
  assert.equal(jaccard.value, 33);
});

test("Momentum memakai tahun berjalan untuk kebaruan", () => {
  const year = new Date().getFullYear();
  const fresh = track({ id: 6, year });
  const old = track({ id: 7, year: year - 30 });
  const momentum = methodOf(buildMethods(seed, [old, fresh], context()), "momentum");
  assert.equal(momentum.results[0].trackId, 6);
  const freshRecency = momentum.results[0].parts.find((p) => p.key === "recency");
  assert.equal(freshRecency.value, 100);
});

test("Lagu yang ditandai kurang cocok dikeluarkan dari semua hasil", () => {
  const disliked = track({ id: 8 });
  const kept = track({ id: 9, title: "Kept" });
  const methods = buildMethods(
    seed,
    [disliked, kept],
    context({ dislikes: [{ ...track({ id: 8 }), features: { ...baseFeatures } }] }),
  );
  for (const method of methods) {
    assert.ok(
      !method.results.some((r) => r.trackId === 8),
      `${method.id} masih memuat lagu yang ditolak`,
    );
  }
});

test("Artis tersembunyi dikeluarkan dari hasil", () => {
  const hidden = track({ id: 10, artistId: 99, artist: "Hidden" });
  const kept = track({ id: 11 });
  const methods = buildMethods(seed, [hidden, kept], context({ hiddenArtistIds: [99] }));
  assert.ok(!methodOf(methods, "sonic").results.some((r) => r.trackId === 10));
});

test("Selera Kamu menjauh dari lagu yang ditolak", () => {
  const like = { ...track({ id: 20, artistId: 20 }), features: { ...baseFeatures } };
  const candidate = track({ id: 21, artistId: 21 });
  const withDislike = methodOf(
    buildMethods(seed, [candidate], context({
      likes: [like, { ...like, id: 22 }],
      dislikes: [{ ...track({ id: 23, artistId: 23 }), features: { ...baseFeatures } }],
    })),
    "taste",
  );
  const withoutDislike = methodOf(
    buildMethods(seed, [candidate], context({ likes: [like, { ...like, id: 22 }] })),
    "taste",
  );
  assert.ok(withDislike.results[0].score < withoutDislike.results[0].score);
  assert.ok(withDislike.results[0].parts.some((p) => p.key === "awayFromDislikes"));
});

test("Fokus mengurutkan kandidat gelombang tanpa mengganti seed", () => {
  const focus = track({ id: 30, artistId: 30, title: "Focus Song", bpm: 100 });
  const similar = track({ id: 31, artistId: 31 });
  const far = track({
    id: 32,
    artistId: 32,
    bpm: 150,
    gain: -20,
    year: 1975,
    genres: ["metal"],
    features: { tempo: 0.9, loud: 0.1, year: 0.3, pop: 0.2, dur: 0.8 },
  });
  const result = buildFocus(focus, [far, focus, similar], context());
  assert.equal(result.trackId, 30);
  assert.equal(result.results[0].trackId, 31);
  assert.ok(!result.results.some((r) => r.trackId === 30));
});

test("dedupePool menggabungkan varian judul yang sama", () => {
  const a = track({ id: 40, title: "Song (Remastered)", rank: 100 });
  const b = track({ id: 41, title: "Song", rank: 500 });
  const deduped = dedupePool([a, b]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].id, 41);
});

test("arrangeWaves menghasilkan gelombang yang tidak beririsan", () => {
  const candidates = [];
  for (let artist = 0; artist < 6; artist += 1) {
    for (let i = 0; i < 4; i += 1) {
      candidates.push(track({
        id: 100 + artist * 10 + i,
        artistId: 200 + artist,
        title: `T${artist}-${i}`,
        relatedRank: artist + 1,
        topPosition: i + 1,
      }));
    }
  }
  const waves = arrangeWaves(candidates, 10);
  const seen = new Set();
  for (const wave of waves) {
    for (const candidate of wave) {
      assert.ok(!seen.has(candidate.id), `lagu ${candidate.id} muncul dua kali`);
      seen.add(candidate.id);
    }
  }
  assert.equal(seen.size, candidates.length);
  assert.ok(waves.length <= 5);
});
