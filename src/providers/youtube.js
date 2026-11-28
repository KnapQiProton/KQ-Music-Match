import YTMusic from "ytmusic-api";

let ytInstance = null;
let ytInitPromise = null;
const ytCache = new Map();
const YT_CACHE_TTL = 30 * 60 * 1000;

async function getYTClient() {
  if (ytInstance) return ytInstance;
  if (!ytInitPromise) {
    ytInitPromise = (async () => {
      const client = new YTMusic();
      await client.initialize();
      ytInstance = client;
      return client;
    })().catch((err) => {
      ytInitPromise = null;
      console.warn("[ytmusic] Gagal inisialisasi ytmusic-api:", err.message);
      return null;
    });
  }
  return ytInitPromise;
}

export async function getYoutubeUpNext(title, artist) {
  if (!title) return [];
  const cacheKey = `${String(title).toLowerCase()}:${String(artist || "").toLowerCase()}`;
  const hit = ytCache.get(cacheKey);
  if (hit && Date.now() < hit.expires) return hit.data;

  try {
    const client = await getYTClient();
    if (!client) return [];

    const query = `${title} ${artist || ""}`.trim();
    const searchResults = await client.searchSongs(query);
    if (!searchResults || searchResults.length === 0) return [];

    const first = searchResults[0];
    if (!first?.videoId) return [];

    const upNextRaw = await client.getUpNexts(first.videoId);
    if (!Array.isArray(upNextRaw)) return [];

    const tracks = upNextRaw
      .map((item, index) => {
        const artistName =
          item.artist?.name ||
          (Array.isArray(item.artists) ? item.artists.map((a) => a.name).join(", ") : "") ||
          "";
        return {
          id: item.videoId,
          videoId: item.videoId,
          title: item.name || "Tanpa judul",
          artist: artistName,
          rank: index + 1,
          ytUrl: `https://music.youtube.com/watch?v=${item.videoId}`,
          source: "youtube",
        };
      })
      .filter((t) => t.id && t.title);

    ytCache.set(cacheKey, { data: tracks, expires: Date.now() + YT_CACHE_TTL });
    return tracks;
  } catch (error) {
    console.warn(`[ytmusic] Up-Next gagal untuk "${title}":`, error.message);
    return [];
  }
}
