const SPOTIFY_CACHE_TTL = 30 * 60 * 1000;
const spotifyCache = new Map();
let tokenCache = null;

async function getSpotifyToken() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (tokenCache && Date.now() < tokenCache.expires) {
    return tokenCache.token;
  }

  try {
    const creds = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${creds}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });

    if (!response.ok) return null;
    const data = await response.json();
    tokenCache = {
      token: data.access_token,
      expires: Date.now() + (data.expires_in - 60) * 1000,
    };
    return tokenCache.token;
  } catch (err) {
    console.warn("[spotify] Gagal otentikasi token:", err.message);
    return null;
  }
}

export function getSpotifyUrl(title, artist, spotifyId = null) {
  if (spotifyId) {
    return `https://open.spotify.com/track/${encodeURIComponent(spotifyId)}`;
  }
  const query = `${title || ""} ${artist || ""}`.trim();
  return `https://open.spotify.com/search/${encodeURIComponent(query)}`;
}

export async function getSpotifyRecommendations(title, artist) {
  if (!title) return [];
  const token = await getSpotifyToken();
  if (!token) return [];

  const cacheKey = `${String(title).toLowerCase()}:${String(artist || "").toLowerCase()}`;
  const hit = spotifyCache.get(cacheKey);
  if (hit && Date.now() < hit.expires) return hit.data;

  try {
    const q = `${title} artist:${artist || ""}`.trim();
    const searchRes = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=1`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!searchRes.ok) return [];
    const searchData = await searchRes.json();
    const track = searchData.tracks?.items?.[0];
    if (!track?.artists?.[0]?.id) return [];

    const artistId = track.artists[0].id;
    const [relatedRes, topRes] = await Promise.all([
      fetch(`https://api.spotify.com/v1/artists/${artistId}/related-artists`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch(`https://api.spotify.com/v1/artists/${artistId}/top-tracks?market=ID`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);

    const relatedData = relatedRes.ok ? await relatedRes.json() : { artists: [] };
    const topData = topRes.ok ? await topRes.json() : { tracks: [] };

    const candidates = [];
    for (const t of topData.tracks || []) {
      candidates.push({
        title: t.name,
        artist: t.artists?.map((a) => a.name).join(", ") || "",
        spotifyId: t.id,
        spotifyUrl: t.external_urls?.spotify || getSpotifyUrl(t.name, t.artists?.[0]?.name, t.id),
        popularity: t.popularity,
        source: "spotify",
      });
    }

    const topRelated = (relatedData.artists || []).slice(0, 5);
    for (const rel of topRelated) {
      try {
        const relTopRes = await fetch(
          `https://api.spotify.com/v1/artists/${rel.id}/top-tracks?market=ID`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (relTopRes.ok) {
          const relTop = await relTopRes.json();
          for (const t of (relTop.tracks || []).slice(0, 3)) {
            candidates.push({
              title: t.name,
              artist: t.artists?.map((a) => a.name).join(", ") || "",
              spotifyId: t.id,
              spotifyUrl: t.external_urls?.spotify || getSpotifyUrl(t.name, t.artists?.[0]?.name, t.id),
              popularity: t.popularity,
              source: "spotify",
            });
          }
        }
      } catch {}
    }

    spotifyCache.set(cacheKey, { data: candidates, expires: Date.now() + SPOTIFY_CACHE_TTL });
    return candidates;
  } catch (error) {
    console.warn(`[spotify] Rekomendasi gagal untuk "${title}":`, error.message);
    return [];
  }
}
