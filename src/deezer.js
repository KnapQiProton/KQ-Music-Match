const API = "https://api.deezer.com";
const CACHE_TTL = 10 * 60 * 1000;
const MAX_CONCURRENT = 6;
const RATE_PER_SECOND = 8;

const cache = new Map();
const inflight = new Map();
const queue = [];
let active = 0;
let tokens = RATE_PER_SECOND;
let lastRefill = Date.now();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function acquire() {
  while (true) {
    const now = Date.now();
    tokens = Math.min(RATE_PER_SECOND * 1.5, tokens + ((now - lastRefill) / 1000) * RATE_PER_SECOND);
    lastRefill = now;
    if (tokens >= 1) {
      tokens -= 1;
      return;
    }
    await sleep(Math.max(30, ((1 - tokens) / RATE_PER_SECOND) * 1000));
  }
}

function pump() {
  while (active < MAX_CONCURRENT && queue.length > 0) {
    const job = queue.shift();
    active += 1;
    job
      .run()
      .then(job.resolve, job.reject)
      .finally(() => {
        active -= 1;
        pump();
      });
  }
}

function schedule(run) {
  return new Promise((resolve, reject) => {
    queue.push({ run, resolve, reject });
    pump();
  });
}

async function request(path) {
  return schedule(async () => {
    await acquire();
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetch(`${API}${path}`, {
          headers: { Accept: "application/json", "User-Agent": "KQ-Music-Match/1.0 (music similarity lab)" },
          signal: AbortSignal.timeout(14000),
        });
        if (response.status === 429) {
          await sleep(1400 + attempt * 800);
          lastError = new Error("Deezer membatasi permintaan (429).");
          continue;
        }
        if (!response.ok) {
          throw new Error(`Deezer membalas ${response.status}.`);
        }
        const json = await response.json();
        if (json?.error) {
          throw new Error(json.error.message || "Deezer mengembalikan error.");
        }
        return json;
      } catch (error) {
        lastError = error;
        if (attempt < 2 && /fetch|timeout|network|429|membatasi/i.test(String(error?.message || ""))) {
          await sleep(500 + attempt * 700);
          continue;
        }
        throw error;
      }
    }
    throw lastError || new Error("Permintaan Deezer gagal.");
  });
}

export async function deezer(path, options = {}) {
  const ttl = options.ttl ?? CACHE_TTL;
  const hit = cache.get(path);
  if (!options.force && hit && Date.now() < hit.expires) {
    return hit.value;
  }
  if (inflight.has(path)) {
    return inflight.get(path);
  }
  const promise = request(path)
    .then((value) => {
      cache.set(path, { value, expires: Date.now() + ttl, stored: Date.now() });
      return value;
    })
    .catch((error) => {
      if (hit && !options.force) return hit.value;
      throw error;
    })
    .finally(() => {
      inflight.delete(path);
    });
  inflight.set(path, promise);
  return promise;
}

export async function deezerSafe(path, fallback, options = {}) {
  try {
    return await deezer(path, options);
  } catch (error) {
    console.warn(`[deezer] ${path}: ${error.message}`);
    return fallback;
  }
}

export async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

export function clearExpiredCache() {
  const now = Date.now();
  for (const [key, entry] of cache.entries()) {
    if (entry.expires < now - 60 * 60 * 1000) cache.delete(key);
  }
}

setInterval(clearExpiredCache, 15 * 60 * 1000).unref();
