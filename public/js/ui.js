import {
  COVER_PLACEHOLDER,
  DICT,
  esc,
  formatDate,
  formatDuration,
  formatRank,
  icon,
  safeUrl,
  t,
  topGenres,
  translateReason,
} from "./state.js";

export function coverSrc(track) {
  return safeUrl(track?.cover) || COVER_PLACEHOLDER;
}

function metaParts(parts) {
  return parts
    .filter((part) => part !== null && part !== undefined && String(part).trim() !== "")
    .map((part) => `<span>${esc(part)}</span>`)
    .join("");
}

function liked(likes, id) {
  return likes.some((like) => String(like.id) === String(id));
}

export function renderHeroCard(track, lang = "en") {
  if (!track) return renderHeroError(t("search_error", lang), lang);
  const genres = (track.genres || []).slice(0, 1).join("");
  const meta = metaParts([
    track.year,
    track.bpm ? `${Math.round(track.bpm)} BPM` : null,
    genres,
    track.duration ? formatDuration(track.duration) : null,
  ]);
  return `
    <div class="hero-card-art">
      <svg class="echo-rings" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" stroke-width="0.7"></circle>
        <circle cx="50" cy="50" r="32" fill="none" stroke="currentColor" stroke-width="0.7"></circle>
        <circle cx="50" cy="50" r="22" fill="none" stroke="currentColor" stroke-width="0.7"></circle>
      </svg>
      <img src="${esc(coverSrc(track))}" alt="" width="360" height="360" fetchpriority="high" />
    </div>
    <div class="hero-card-body">
      <div class="hero-card-label">
        <span class="eyebrow">${t("daily_seed_title", lang)}</span>
        <span class="hero-card-source">Deezer chart</span>
      </div>
      <h2 class="hero-card-title">${esc(track.title)}</h2>
      <p class="hero-card-artist">${esc(track.artist)}</p>
      <div class="hero-card-meta">${meta}</div>
      <button type="button" class="primary-button" data-action="use-seed" data-track-id="${esc(track.id)}">
        ${lang === "id" ? "Bedah lagu ini" : "Analyze this track"}
      </button>
      <p class="hero-card-note">
        ${lang === "id"
          ? "Preview 30 detik. Seed dipilih dari chart Deezer, bukan kurasi editor KQ Music Match."
          : "30-second preview. Seed is selected from Deezer charts, not editorially curated."}
      </p>
    </div>
  `;
}

export function renderHeroError(message, lang = "en") {
  return `
    <div class="hero-card-body">
      <p class="eyebrow">${t("daily_seed_title", lang)}</p>
      <h2 class="hero-card-title">${lang === "id" ? "Chart belum bisa dibaca." : "Charts unavailable."}</h2>
      <p class="hero-card-note">${esc(message)} ${lang === "id" ? "Kamu masih bisa mencari lagu lewat kolom pencarian." : "You can still search for any track."}</p>
      <button type="button" class="text-button" data-action="retry-chart">${lang === "id" ? "Coba chart lagi" : "Retry charts"}</button>
    </div>
  `;
}

export function renderQuickSeeds(tracks, lang = "en") {
  return tracks
    .map(
      (track) => `
        <button
          type="button"
          class="quick-seed"
          data-action="use-seed"
          data-track-id="${esc(track.id)}"
          aria-label="${lang === "id" ? "Bedah" : "Analyze"} ${esc(track.title)} ${lang === "id" ? "oleh" : "by"} ${esc(track.artist)}"
        >${esc(track.title)}</button>
      `,
    )
    .join("");
}

export function renderSearchState({ status, query, results = [], active = -1, error = "" }, lang = "en") {
  if (status === "loading") {
    return `
      <div class="search-state" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <span>${lang === "id" ? `Mencari <strong>${esc(query)}</strong> di Deezer.` : `Searching for <strong>${esc(query)}</strong>...`}</span>
      </div>
    `;
  }

  if (status === "error") {
    return `
      <div class="search-state" role="status">
        <span>${esc(error || t("search_error", lang))}</span>
        <button type="button" class="text-button" data-action="retry-search">${lang === "id" ? "Coba lagi" : "Try again"}</button>
      </div>
    `;
  }

  if (status === "empty") {
    return `
      <div class="search-state" role="status">
        <span>${lang === "id" ? `Tidak ada hasil untuk <strong>${esc(query)}</strong>. Coba judul lain atau nama artis.` : `No results for <strong>${esc(query)}</strong>. Try another title or artist name.`}</span>
      </div>
    `;
  }

  if (status !== "results") return "";

  return results
    .map(
      (track, index) => `
        <button
          type="button"
          class="search-item ${index === active ? "is-active" : ""}"
          data-action="use-seed"
          data-track-id="${esc(track.id)}"
          data-index="${index}"
          role="option"
          aria-selected="${index === active}"
        >
          <img src="${esc(coverSrc(track))}" alt="" width="36" height="36" loading="lazy" />
          <span class="search-item-body">
            <strong>${esc(track.title)}</strong>
            <small>${esc(track.artist)}${track.year ? ` · ${esc(track.year)}` : ""}</small>
          </span>
          ${track.rank ? `<span class="search-item-rank">${formatRank(track.rank)}</span>` : ""}
        </button>
      `,
    )
    .join("");
}

export function renderSeedLoading(lang = "en") {
  return `
    <div class="seed-loading">
      <div class="skeleton skeleton-cover"></div>
      <div class="skeleton skeleton-line wide"></div>
      <div class="skeleton skeleton-line"></div>
      <p class="seed-loading-note">${lang === "id" ? "Membaca metadata lagu..." : "Reading track metadata..."}</p>
    </div>
  `;
}

export function renderSeedError(message, lang = "en") {
  return `
    <div class="state-card">
      <h3>${lang === "id" ? "Lagu tidak bisa dibaca" : "Could not read track"}</h3>
      <p>${esc(message)}</p>
      <div class="state-actions">
        <button type="button" class="text-button" data-action="focus-search">${lang === "id" ? "Coba cari lagu lain" : "Search another track"}</button>
      </div>
    </div>
  `;
}

export function renderSonicRadar(features = {}, lang = "en") {
  const axes = [
    { label: "Tempo", key: "tempo" },
    { label: lang === "id" ? "Energi" : "Energy", key: "loud" },
    { label: lang === "id" ? "Era" : "Era", key: "year" },
    { label: lang === "id" ? "Durasi" : "Duration", key: "dur" },
    { label: lang === "id" ? "Pop" : "Popularity", key: "pop" },
  ];
  const cx = 95;
  const cy = 88;
  const radius = 54;
  const n = axes.length;

  const rings = [0.35, 0.7, 1.0].map((scale) => {
    const pts = axes.map((_, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return `${(cx + radius * scale * Math.cos(angle)).toFixed(1)},${(cy + radius * scale * Math.sin(angle)).toFixed(1)}`;
    }).join(" ");
    return `<polygon points="${pts}" class="radar-ring" fill="none" stroke="var(--line)" stroke-width="1" />`;
  }).join("");

  const spokes = axes.map((axis, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    const lx = cx + (radius + 15) * Math.cos(angle);
    const ly = cy + (radius + 15) * Math.sin(angle);
    return `
      <line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line-soft)" stroke-width="1" stroke-dasharray="2 2" />
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" class="radar-label" text-anchor="middle" dominant-baseline="central">${axis.label}</text>
    `;
  }).join("");

  const dataPoints = axes.map((axis, i) => {
    const raw = Number(features[axis.key]);
    const val = Number.isFinite(raw) ? Math.max(0.15, Math.min(1.0, raw)) : 0.25;
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const x = cx + radius * val * Math.cos(angle);
    const y = cy + radius * val * Math.sin(angle);
    return { x, y };
  });

  const polygonPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const dots = dataPoints.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" class="radar-dot" fill="var(--signal)" />`).join("");

  return `
    <div class="sonic-radar-box">
      <div class="sonic-radar-head">
        <span>${lang === "id" ? "Radar Sonic DNA" : "Sonic DNA Radar"}</span>
        <span class="radar-pill">5D</span>
      </div>
      <div class="sonic-radar-canvas">
        <svg viewBox="0 0 190 176" class="sonic-radar-svg" aria-label="Sonic radar polygon">
          <defs>
            <linearGradient id="radarGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="var(--signal)" stop-opacity="0.45" />
              <stop offset="100%" stop-color="var(--method-sonic)" stop-opacity="0.18" />
            </linearGradient>
          </defs>
          ${rings}
          ${spokes}
          <polygon points="${polygonPoints}" fill="url(#radarGrad)" stroke="var(--signal)" stroke-width="2" class="radar-polygon" />
          ${dots}
        </svg>
      </div>
    </div>
  `;
}

export function renderSeedPanel(first, second = [], third = "en") {
  const isObj = first && typeof first === "object" && "seed" in first;
  const seed = isObj ? first.seed : first;
  const likes = (isObj ? first.likes : second) || [];
  const lang = (isObj ? first.lang : third) || "en";
  if (!seed) return "";
  const meta = metaParts([
    seed.year,
    seed.bpm ? `${Math.round(seed.bpm)} BPM` : null,
    seed.gain != null ? `${seed.gain.toFixed(1)} dB` : null,
    (seed.genres || []).slice(0, 2).join(" / "),
    seed.duration ? formatDuration(seed.duration) : null,
  ]);
  const features = seed.features || {};
  const rows = [
    {
      label: "Tempo",
      value: seed.bpm ? `${Math.round(seed.bpm)} BPM` : (lang === "id" ? "tidak terdaftar" : "unlisted"),
      percent: Number.isFinite(features.tempo) ? Math.round(features.tempo * 100) : 45,
    },
    {
      label: lang === "id" ? "Kekerasan" : "Loudness",
      value: seed.gain != null ? `${seed.gain.toFixed(1)} dB` : (lang === "id" ? "standar (-8 dB)" : "standard (-8 dB)"),
      percent: Number.isFinite(features.loud) ? Math.round(features.loud * 100) : 55,
    },
    {
      label: lang === "id" ? "Era" : "Release era",
      value: seed.year ? String(seed.year) : (lang === "id" ? "rilis terbaru" : "recent release"),
      percent: Number.isFinite(features.year) ? Math.round(features.year * 100) : 85,
    },
    {
      label: lang === "id" ? "Durasi" : "Duration",
      value: seed.duration ? formatDuration(seed.duration) : (lang === "id" ? "tidak tersedia" : "n/a"),
      percent: Number.isFinite(features.dur) ? Math.round(features.dur * 100) : 35,
    },
    {
      label: lang === "id" ? "Popularitas" : "Popularity",
      value: Number.isFinite(seed.rank) && seed.rank > 0 ? formatRank(seed.rank, lang) : (lang === "id" ? "independen" : "independent"),
      percent: Number.isFinite(features.pop) && features.pop > 0 ? Math.round(features.pop * 100) : 25,
    },
  ];
  const isLiked = liked(likes, seed.id);
  const artistUrl = seed.artistId ? `https://www.deezer.com/artist/${seed.artistId}` : "";
  const deezerUrl = safeUrl(seed.deezerUrl) || `https://www.deezer.com/track/${seed.id}`;
  const related = seed.related || [];

  return `
    <div class="seed-cover-wrap">
      <img src="${esc(coverSrc(seed))}" alt="" width="300" height="300" />
    </div>
    <p class="seed-label">${t("seed_badge", lang)}</p>
    <h3 class="seed-title">${esc(seed.title || (lang === "id" ? "Lagu tanpa judul" : "Untitled Track"))}</h3>
    <p class="seed-artist">
      ${artistUrl ? `<a href="${esc(artistUrl)}" target="_blank" rel="noopener">${esc(seed.artist || (lang === "id" ? "Artis tidak dikenal" : "Unknown Artist"))}</a>` : esc(seed.artist || (lang === "id" ? "Artis tidak dikenal" : "Unknown Artist"))}
    </p>
    <div class="seed-meta">${meta}</div>

    <div class="seed-profile">
      <div class="seed-profile-head">
        <span>${lang === "id" ? "Profil sinyal" : "Signal profile"}</span>
        <span>${lang === "id" ? "metadata Deezer" : "Deezer metadata"}</span>
      </div>
      ${rows
        .map(
          (row) => `
            <div class="profile-row">
              <div class="profile-row-top">
                <span>${esc(row.label)}</span>
                <strong>${esc(row.value)}</strong>
              </div>
              <div class="profile-bar"><span style="--bar: ${Math.max(2, Math.min(100, row.percent))}%"></span></div>
            </div>
          `,
        )
        .join("")}
    </div>

    ${renderSonicRadar(features, lang)}

    ${
      related.length
        ? `
          <div class="seed-related">
            <p class="seed-related-label">${lang === "id" ? "Artis terkait" : "Related artists"}</p>
            <div class="related-row">
              ${related
                .slice(0, 5)
                .map(
                  (artist) =>
                    `<img src="${esc(safeUrl(artist.picture) || COVER_PLACEHOLDER)}" alt="${esc(artist.name)}" width="28" height="28" title="${esc(artist.name)}" />`,
                )
                .join("")}
              ${related.length > 5 ? `<span class="related-more">+${related.length - 5}</span>` : ""}
            </div>
          </div>
        `
        : ""
    }

    <div class="seed-actions">
      <button
        type="button"
        class="primary-button seed-play"
        data-action="play-track"
        data-queue="seed"
        data-track-id="${esc(seed.id)}"
        ${seed.preview ? "" : "disabled"}
      >${seed.preview ? (lang === "id" ? "Putar preview" : "Play preview") : (lang === "id" ? "Preview tidak tersedia" : "Preview unavailable")}</button>
      <button
        type="button"
        class="icon-button ${isLiked ? "is-liked" : ""}"
        data-action="like-track"
        data-track-id="${esc(seed.id)}"
        aria-pressed="${isLiked}"
        aria-label="${isLiked ? t("like_remove", lang, { title: seed.title }) : t("like_save", lang, { title: seed.title })}"
      >${icon("heart")}</button>
      <a
        class="icon-button"
        href="${esc(deezerUrl)}"
        target="_blank"
        rel="noopener"
        aria-label="${t("open_deezer", lang)}: ${esc(seed.title)}"
      >${icon("external")}</a>
    </div>
    <p class="seed-note">
      ${lang === "id"
        ? "BPM, gain, dan genre dibaca dari metadata Deezer, bukan analisis gelombang audio. Preview hanya 30 detik."
        : "BPM, gain, and genre are read from Deezer metadata, not raw audio waveforms. Preview is 30 seconds."}
    </p>
  `;
}

function collectionItem(track, { queue, removeAction, removeLabel, seedAction, seedLabel, lang = "en" }) {
  const hasPreview = Boolean(track.preview);
  const playLabel = t("play_preview", lang, { title: track.title, artist: track.artist });
  return `
    <li class="collection-item" data-track-id="${esc(track.id)}">
      <img src="${esc(coverSrc(track))}" alt="" width="40" height="40" loading="lazy" />
      <div class="collection-item-body">
        <p class="collection-item-title">${esc(track.title)}</p>
        <p class="collection-item-sub">${esc(track.artist)}${track.year ? ` · ${esc(track.year)}` : ""}</p>
      </div>
      <div class="collection-item-actions">
        ${
          queue
            ? `
              <button
                type="button"
                class="icon-button"
                data-action="play-track"
                data-queue="${esc(queue)}"
                data-track-id="${esc(track.id)}"
                aria-label="${esc(playLabel)}"
                ${hasPreview ? "" : "disabled"}
              >${icon("play")}</button>
            `
            : ""
        }
        ${
          seedAction
            ? `
              <button
                type="button"
                class="icon-button"
                data-action="seed-track"
                data-track-id="${esc(track.id)}"
                aria-label="${esc(seedLabel || (lang === "id" ? `Jadikan ${track.title} sebagai seed` : `Set ${track.title} as seed`))}"
              >${icon("seed")}</button>
            `
            : ""
        }
        <button
          type="button"
          class="icon-button"
          data-action="${esc(removeAction)}"
          data-track-id="${esc(track.id)}"
          aria-label="${esc(removeLabel)}"
        >${icon("close")}</button>
      </div>
    </li>
  `;
}

export function renderCollection({ likes, dislikes = [], hiddenArtists = [], history, lab, lang = "en" }) {
  const genres = topGenres(likes, 3);
  const tasteUnlocked = likes.length >= 2;
  const remaining = Math.max(0, 2 - likes.length);

  return `
    <section class="collection-section">
      <h3>${lang === "id" ? "Disimpan" : "Saved"} (${likes.length})</h3>
      ${
        likes.length
          ? `
            <ul class="collection-list">
              ${likes
                .map((track) =>
                  collectionItem(track, {
                    queue: "likes",
                    removeAction: "remove-like",
                    removeLabel: lang === "id" ? `Hapus ${track.title} dari koleksi` : `Remove ${track.title} from collection`,
                    seedAction: true,
                    seedLabel: t("seed_make", lang, { title: track.title }),
                    lang,
                  }),
                )
                .join("")}
            </ul>
            <button type="button" class="text-button collection-clear" data-action="clear-likes">
              ${lang === "id" ? "Hapus semua like" : "Clear all likes"}
            </button>
          `
          : `
            <p class="collection-empty">
              ${t("collection_empty_saved", lang)}
            </p>
          `
      }
    </section>

    <section class="collection-section">
      <h3>${lang === "id" ? "Baru dibuka" : "History"} (${history.length})</h3>
      ${
        history.length
          ? `
            <ul class="collection-list">
              ${history
                .map((track) =>
                  collectionItem(track, {
                    removeAction: "remove-history",
                    removeLabel: lang === "id" ? `Hapus ${track.title} dari riwayat` : `Remove ${track.title} from history`,
                    seedAction: true,
                    seedLabel: t("seed_make", lang, { title: track.title }),
                    lang,
                  }),
                )
                .join("")}
            </ul>
            <button type="button" class="text-button collection-clear" data-action="clear-history">
              ${t("clear_history_btn", lang)}
            </button>
          `
          : `
            <p class="collection-empty">
              ${t("collection_empty_history", lang)}
            </p>
          `
      }
    </section>

    <section class="collection-section">
      <h3>${lang === "id" ? "Kurang cocok" : "Not for me"} (${dislikes.length})</h3>
      ${
        dislikes.length
          ? `
            <ul class="collection-list">
              ${dislikes
                .map((track) =>
                  collectionItem(track, {
                    removeAction: "remove-dislike",
                    removeLabel: lang === "id" ? `Batal tandai ${track.title} kurang cocok` : `Undo not-for-me for ${track.title}`,
                    lang,
                  }),
                )
                .join("")}
            </ul>
          `
          : `
            <p class="collection-empty">
              ${lang === "id" ? "Belum ada lagu yang ditandai kurang cocok." : "No tracks marked not for me yet."}
            </p>
          `
      }
    </section>

    <section class="collection-section">
      <h3>${lang === "id" ? "Artis tersembunyi" : "Hidden artists"} (${hiddenArtists.length})</h3>
      ${
        hiddenArtists.length
          ? `
            <ul class="collection-list">
              ${hiddenArtists
                .map(
                  (item) => `
                    <li class="collection-item" data-artist-id="${esc(item.artistId)}">
                      <div class="collection-item-body">
                        <p class="collection-item-title">${esc(item.artist || item.artistId)}</p>
                      </div>
                      <div class="collection-item-actions">
                        <button
                          type="button"
                          class="icon-button"
                          data-action="remove-hidden-artist"
                          data-track-id="${esc(item.artistId)}"
                          aria-label="${lang === "id" ? `Tampilkan lagi ${esc(item.artist || item.artistId)}` : `Show ${esc(item.artist || item.artistId)} again`}"
                        >${icon("close")}</button>
                      </div>
                    </li>`,
                )
                .join("")}
            </ul>
          `
          : `
            <p class="collection-empty">
              ${lang === "id" ? "Belum ada artis yang disembunyikan." : "No hidden artists yet."}
            </p>
          `
      }
    </section>

    <div class="taste-box">
      <h3>${lang === "id" ? `Selera Kamu ${tasteUnlocked ? "aktif" : "terkunci"}` : `Your Taste is ${tasteUnlocked ? "active" : "locked"}`}</h3>
      ${
        tasteUnlocked
          ? `
            <p>
              ${lang === "id"
                ? `Metode ini menghitung pusat dari ${likes.length} lagu yang kamu simpan.`
                : `This method calculates the centroid of your ${likes.length} saved songs.`}
              ${genres.length ? (lang === "id" ? `Rumpun teratas: ${esc(genres.join(", "))}.` : `Top genres: ${esc(genres.join(", "))}.`) : (lang === "id" ? "Genre belum cukup lengkap untuk membaca rumpun." : "Genre data not yet sufficient.")}
            </p>
            <button type="button" class="primary-button" data-action="use-taste">
              ${lang === "id" ? "Buka metode Selera Kamu" : "Open Your Taste method"}
            </button>
          `
          : `
            <p>
              ${lang === "id"
                ? `Simpan ${remaining} lagu lagi untuk membuka metode ini. Selera dihitung dari fitur dan genre lagu yang kamu simpan, bukan dari akun atau profil di server.`
                : `Save ${remaining} more song(s) to unlock this method. Taste is computed from features and genres of your saved songs, with zero server tracking.`}
            </p>
          `
      }
    </div>
  `;
}
