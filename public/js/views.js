import {
  COVER_PLACEHOLDER,
  DICT,
  esc,
  icon,
  safeUrl,
  t,
  translateReason,
} from "./state.js";

const trackUrl = (track) =>
  safeUrl(track?.deezerUrl) || `https://www.deezer.com/track/${encodeURIComponent(track?.id || "")}`;

const coverOf = (track) => safeUrl(track?.cover) || COVER_PLACEHOLDER;

function trackMap(lab) {
  return new Map((lab?.candidates || []).map((candidate) => [String(candidate.id), candidate]));
}

function isLiked(likes, id) {
  return likes.some((like) => String(like.id) === String(id));
}

const PART_LABELS = {
  tempo: ["Tempo", "Tempo"],
  loudness: ["Kekerasan sinyal", "Loudness"],
  year: ["Tahun", "Year"],
  popularity: ["Popularitas", "Popularity"],
  duration: ["Durasi", "Duration"],
  genre: ["Genre", "Genre"],
  graph: ["Graph", "Graph"],
  collaborator: ["Kolaborator", "Collaborator"],
  sameArtist: ["Artis sama", "Same artist"],
  audience: ["Skala audiens", "Audience size"],
  upNext: ["Up-Next YouTube", "YouTube Up-Next"],
  jaccard: ["Irisan Jaccard", "Jaccard overlap"],
  directNeighbor: ["Tetangga langsung", "Direct neighbor"],
  label: ["Label sama", "Same label"],
  topPosition: ["Posisi teratas", "Top position"],
  recency: ["Kebaruan", "Recency"],
  viral: ["Sedang viral", "Going viral"],
  distance: ["Jarak dari seed", "Distance from seed"],
  adjacency: ["Genre bersebelahan", "Adjacent genre"],
  quality: ["Kualitas (rank)", "Quality (rank)"],
  deepCut: ["Deep cut", "Deep cut"],
  tasteFit: ["Kedekatan fitur", "Feature fit"],
  genreFit: ["Kecocokan genre", "Genre fit"],
  likedArtist: ["Artis yang disimpan", "Saved artist"],
  awayFromDislikes: ["Jauh dari yang ditolak", "Away from dislikes"],
};

function partsHtml(result, state) {
  const parts = (result.parts || []).filter((part) => Number.isFinite(part.value));
  if (!parts.length) return "";
  const lang = state.lang || "en";
  const open = state.openParts?.has(String(result.trackId));
  const rows = parts
    .map((part) => {
      const label = PART_LABELS[part.key]?.[lang === "id" ? 0 : 1] || part.key;
      return `
        <div class="score-part">
          <span class="score-part-label">${esc(label)}</span>
          <span class="score-part-bar"><span style="--score: ${part.value}%"></span></span>
          <span class="score-part-value">${part.value}</span>
        </div>`;
    })
    .join("");
  return `
    <div class="result-parts" ${open ? "" : "hidden"} data-parts-for="${esc(result.trackId)}">
      <p class="result-parts-title">${lang === "id" ? "Rincian skor" : "Score breakdown"}</p>
      ${rows}
    </div>`;
}

function focusActive(state) {
  return Boolean(state.focusId && state.lab?.focus?.results?.length);
}

function subLine(track) {
  return [track.artist, track.album, track.year].filter(Boolean).join(" · ");
}

function sourceBadges(track, lang = "en") {
  const sources = track?.sources || ["deezer"];
  const badges = [];
  if (sources.includes("deezer")) {
    const title = lang === "id" ? "Katalog & preview Deezer" : "Deezer catalog & audio preview";
    badges.push(`<span class="source-tag tag-deezer" title="${esc(title)}">Deezer</span>`);
  }
  if (sources.includes("youtube") || track?.ytUrl) {
    const url = track?.ytUrl || `https://music.youtube.com/search?q=${encodeURIComponent(`${track?.title} ${track?.artist}`)}`;
    const title = lang === "id" ? "Buka di YouTube Music" : "Open on YouTube Music";
    badges.push(`<a href="${esc(url)}" target="_blank" rel="noopener" class="source-tag tag-youtube" title="${esc(title)}">YT Music</a>`);
  }
  if (sources.includes("spotify") || track?.spotifyUrl) {
    const url = track?.spotifyUrl || `https://open.spotify.com/search/${encodeURIComponent(`${track?.title} ${track?.artist}`)}`;
    const title = lang === "id" ? "Buka di Spotify" : "Open on Spotify";
    badges.push(`<a href="${esc(url)}" target="_blank" rel="noopener" class="source-tag tag-spotify" title="${esc(title)}">Spotify</a>`);
  }
  if (track?.isViral || sources.includes("reels")) {
    const title = lang === "id" ? "Trending di Instagram Reels & Video Pendek" : "Trending on Instagram Reels & Short Videos";
    badges.push(`<span class="source-tag tag-reels" title="${esc(title)}">🔥 Reels</span>`);
  }
  return `<div class="source-tags">${badges.join("")}</div>`;
}

function topSet(method, size = 8) {
  return new Set((method?.results || []).slice(0, size).map((result) => String(result.trackId)));
}

function methodTabs(state) {
  const lang = state.lang || "en";
  return `
    <div class="method-tabs" role="tablist" aria-label="${lang === "id" ? "Metode rekomendasi" : "Recommendation methods"}">
      ${state.lab.methods
        .map(
          (method) => {
            const meta = DICT[lang]?.methods?.[method.id] || method;
            return `
            <button
              type="button"
              role="tab"
              class="method-tab ${method.available ? "" : "is-locked"}"
              id="method-tab-${esc(method.id)}"
              aria-selected="${state.method === method.id}"
              aria-controls="method-panel"
              tabindex="${state.method === method.id ? "0" : "-1"}"
              data-action="set-method"
              data-method="${esc(method.id)}"
              style="--method-color: ${esc(method.color)}"
            >
              <span class="method-order">${String(method.order).padStart(2, "0")}</span>
              <span>${esc(meta.name || method.name)}</span>
              ${method.available ? "" : icon("lock")}
            </button>
          `;
          },
        )
        .join("")}
    </div>
  `;
}

function methodIntro(method, state) {
  const lang = state.lang || "en";
  const meta = DICT[lang]?.methods?.[method.id] || method;
  const name = meta.name || method.name;
  const formula = meta.formula || method.formula;
  const desc = meta.desc || method.description;
  const blind = meta.blind || method.blind;

  return `
    <div class="method-intro">
      <div class="method-intro-top">
        <h3>${esc(name)}</h3>
        <p class="formula">${esc(formula)}</p>
      </div>
      <p>${esc(desc)}</p>
      <div class="method-intro-meta">
        <span>${t("results_count", lang, { count: method.results.length })}</span>
        <span>${t("candidates_count", lang, { count: state.lab.candidates.length })}</span>
        ${state.lab.meta?.poolCount ? `<span>${lang === "id" ? `Pool ${state.lab.meta.poolCount} lagu` : `Pool of ${state.lab.meta.poolCount} tracks`}</span>` : ""}
        <span>${t("wave_status", lang, { wave: state.wave + 1, total: state.waveCount })}</span>
        <span>${t("likes_saved", lang, { count: state.likes.length })}</span>
        ${(state.dislikes || []).length ? `<span>${lang === "id" ? `${state.dislikes.length} ditandai kurang cocok` : `${state.dislikes.length} marked not for me`}</span>` : ""}
      </div>
      <p class="method-note">
        ${t("blind_to", lang)}${esc(blind)}${method.note ? `<br />${esc(translateReason(method.note, lang))}` : ""}
      </p>
    </div>
  `;
}

function lockedCard(method, state) {
  const lang = state.lang || "en";
  if (method.id === "taste") {
    return `
      <div class="state-card">
        <h3>${t("locked_taste_title", lang)}</h3>
        <p>${t("locked_taste_desc", lang, { current: state.likes.length })}</p>
        <div class="state-actions">
          <button type="button" class="primary-button" data-action="open-collection">${t("btn_open_collection", lang)}</button>
          <button type="button" class="text-button" data-action="set-method" data-method="sonic">
            ${t("btn_back_sonic", lang)}
          </button>
        </div>
      </div>
    `;
  }

  if (method.id === "colisten") {
    return `
      <div class="state-card">
        <h3>${t("locked_colisten_title", lang)}</h3>
        <p>${t("locked_colisten_desc", lang)}</p>
        <div class="state-actions">
          <button type="button" class="text-button" data-action="set-method" data-method="sonic">
            ${t("btn_back_sonic", lang)}
          </button>
          <button type="button" class="text-button" data-action="set-method" data-method="wild">
            ${t("btn_try_wild", lang)}
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div class="state-card">
      <h3>${lang === "id" ? "Metode ini belum punya hasil." : "No results for this method yet."}</h3>
      <p>${lang === "id" ? "Kandidat untuk lagu ini tidak cukup untuk menghitung skor. Coba metode lain atau ganti lagu seed." : "Candidate pool is too small to calculate scores for this seed. Try another method or seed track."}</p>
      <div class="state-actions">
        <button type="button" class="text-button" data-action="set-method" data-method="sonic">
          ${t("btn_back_sonic", lang)}
        </button>
      </div>
    </div>
  `;
}

function resultRow({ track, result, index, state, queue, sharedCount }) {
  const lang = state.lang || "en";
  const liked = isLiked(state.likes, track.id);
  const preview = Boolean(track.preview);
  const flagText = lang === "id" ? `+${sharedCount} metode` : `+${sharedCount} methods`;
  const flag = sharedCount > 0 ? `<span class="result-flag">${flagText}</span>` : "";
  const reasonText = translateReason(result.reason, lang);
  const noteText = result.note ? translateReason(result.note, lang) : null;
  const playLabel = preview
    ? t("play_preview", lang, { title: track.title, artist: track.artist })
    : t("preview_unavailable", lang, { title: track.title });
  const likeLabel = liked
    ? t("like_remove", lang, { title: track.title })
    : t("like_save", lang, { title: track.title });
  const seedLabel = t("seed_make", lang, { title: track.title });
  const deezerLabel = `${t("open_deezer", lang)}: ${track.title}`;
  const disliked = (state.dislikes || []).some((item) => String(item.id) === String(track.id));
  const isFocus = String(state.focusId || "") === String(track.id);
  const partsOpen = state.openParts?.has(String(track.id));
  const dislikeLabel = lang === "id"
    ? disliked ? `Batal tandai ${track.title} kurang cocok` : `Tandai ${track.title} kurang cocok`
    : disliked ? `Undo not-for-me for ${track.title}` : `Mark ${track.title} as not for me`;
  const focusLabel = lang === "id"
    ? isFocus ? `Hapus fokus ${track.title}` : `Lebih seperti ${track.title}`
    : isFocus ? `Clear focus ${track.title}` : `More like ${track.title}`;

  return `
    <li class="result-row" data-track-id="${esc(track.id)}">
      <span class="result-rank">${String(index + 1).padStart(2, "0")}</span>
      <button
        type="button"
        class="result-cover"
        data-action="play-track"
        data-queue="${esc(queue)}"
        data-track-id="${esc(track.id)}"
        aria-label="${esc(playLabel)}"
        ${preview ? "" : "disabled"}
      >
        <img src="${esc(coverOf(track) || "")}" alt="" width="52" height="52" loading="lazy" />
        <span class="result-cover-overlay">
          <svg class="icon-play" aria-hidden="true"><use href="#i-play"></use></svg>
          <svg class="icon-pause" aria-hidden="true"><use href="#i-pause"></use></svg>
        </span>
      </button>
      <div class="result-body">
        <div class="result-title-row">
          <p class="result-title">${esc(track.title)}</p>
          <span class="now-playing-eq" aria-hidden="true"><span></span><span></span><span></span></span>
          ${sourceBadges(track, lang)}
        </div>
        <p class="result-sub">${esc(subLine(track))}</p>
        <p class="result-reason">${esc(reasonText)} ${flag}</p>
        ${noteText ? `<p class="result-note">${esc(noteText)}</p>` : ""}
        <div class="result-tools">
          <button
            type="button"
            class="tool-button"
            data-action="toggle-parts"
            data-track-id="${esc(track.id)}"
            aria-expanded="${partsOpen}"
          >${lang === "id" ? "Rincian skor" : "Score breakdown"}</button>
          <button
            type="button"
            class="tool-button"
            data-action="hide-artist"
            data-artist-id="${esc(track.artistId || "")}"
            data-artist="${esc(track.artist)}"
          >${lang === "id" ? `Sembunyikan ${esc(track.artist)}` : `Hide ${esc(track.artist)}`}</button>
        </div>
        ${partsHtml(result, state)}
      </div>
      <div class="result-side">
        <div class="score-block">
          <p class="score-value">${result.score}</p>
          <p class="score-label">${t("score_label", lang)}</p>
          <div class="score-bar"><span style="--score: ${result.score}%"></span></div>
        </div>
        <div class="result-actions">
          <button
            type="button"
            class="icon-button ${liked ? "is-liked" : ""}"
            data-action="like-track"
            data-track-id="${esc(track.id)}"
            aria-pressed="${liked}"
            aria-label="${esc(likeLabel)}"
          >${icon("heart")}</button>
          <button
            type="button"
            class="icon-button ${disliked ? "is-disliked" : ""}"
            data-action="dislike-track"
            data-track-id="${esc(track.id)}"
            aria-pressed="${disliked}"
            aria-label="${esc(dislikeLabel)}"
            title="${esc(dislikeLabel)}"
          >${icon("close")}</button>
          <button
            type="button"
            class="icon-button ${isFocus ? "is-focus" : ""}"
            data-action="focus-track"
            data-track-id="${esc(track.id)}"
            aria-pressed="${isFocus}"
            aria-label="${esc(focusLabel)}"
            title="${esc(focusLabel)}"
          >${icon("target")}</button>
          <button
            type="button"
            class="icon-button"
            data-action="seed-track"
            data-track-id="${esc(track.id)}"
            aria-label="${esc(seedLabel)}"
          >${icon("seed")}</button>
          <a
            class="icon-button"
            href="${esc(trackUrl(track))}"
            target="_blank"
            rel="noopener"
            aria-label="${esc(deezerLabel)}"
          >${icon("external")}</a>
        </div>
      </div>
    </li>
  `;
}

export function renderReco(state) {
  const lang = state.lang || "en";
  const method = state.lab.methods.find((item) => item.id === state.method) || state.lab.methods[0];
  const map = trackMap(state.lab);
  const counts = new Map();
  for (const other of state.lab.methods) {
    if (other.id === method.id) continue;
    for (const id of topSet(other)) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const focusing = focusActive(state);
  const sourceResults = focusing ? state.lab.focus.results : method.results;
  const rows = sourceResults
    .map((result, index) => {
      const track = map.get(String(result.trackId));
      return track ? { track, result, index } : null;
    })
    .filter(Boolean);
  const focusBanner = focusing
    ? `
      <div class="focus-banner">
        <p>
          ${lang === "id"
            ? `Diurutkan ulang mengikuti <strong>${esc(state.lab.focus.title)}</strong> oleh ${esc(state.lab.focus.artist)}. Seed tetap ${esc(state.lab.seed.title)}.`
            : `Re-ranked around <strong>${esc(state.lab.focus.title)}</strong> by ${esc(state.lab.focus.artist)}. Seed stays ${esc(state.lab.seed.title)}.`}
        </p>
        <button type="button" class="text-button" data-action="clear-focus">${lang === "id" ? "Hapus fokus" : "Clear focus"}</button>
      </div>`
    : "";

  return `
    ${methodTabs(state)}
    <div id="method-panel" role="tabpanel" aria-labelledby="method-tab-${esc(method.id)}">
      ${methodIntro(method, state)}
      ${focusBanner}
      ${
        !focusing && !method.available
          ? lockedCard(method, state)
          : rows.length === 0
            ? `
              <div class="state-card">
                <h3>${lang === "id" ? "Belum ada hasil yang bisa ditampilkan." : "No results to display."}</h3>
                <p>${lang === "id" ? "Kandidat untuk lagu ini terlalu sedikit. Coba metode lain atau ganti lagu seed." : "Too few candidates for this track. Try another method or switch seed."}</p>
                <div class="state-actions">
                  ${
                    state.waveCount > 1
                      ? `<button type="button" class="text-button" data-action="refresh-wave">${lang === "id" ? "Coba gelombang lain" : "Try another wave"}</button>`
                      : ""
                  }
                  <button type="button" class="text-button" data-action="set-method" data-method="sonic">
                    ${t("btn_back_sonic", lang)}
                  </button>
                </div>
              </div>
            `
            : `
              <ol class="result-list">
                ${rows
                  .map(({ track, result, index }) =>
                    resultRow({
                      track,
                      result,
                      index,
                      state,
                      queue: "reco",
                      sharedCount: counts.get(String(track.id)) || 0,
                    }),
                  )
                  .join("")}
              </ol>
            `
      }
    </div>
  `;
}

function isPresetActive(preset, weights) {
  return Object.entries(preset.weights).every(([id, value]) => Number(weights[id]) === value);
}

export function computeBlend(lab, weights) {
  const map = trackMap(lab);
  const active = lab.methods.filter(
    (method) => method.available && method.results.length > 0 && Number(weights[method.id]) > 0,
  );
  const totalWeight = active.reduce((sum, method) => sum + Number(weights[method.id]), 0);
  if (active.length === 0 || totalWeight <= 0) {
    return { active: [], totalWeight: 0, tracks: [] };
  }

  const maxByMethod = new Map(
    active.map((method) => [
      method.id,
      Math.max(1, ...method.results.map((result) => result.score)),
    ]),
  );
  const accumulated = new Map();

  for (const method of active) {
    const maximum = maxByMethod.get(method.id);
    const weight = Number(weights[method.id]);
    for (const result of method.results) {
      const track = map.get(String(result.trackId));
      if (!track) continue;
      const key = String(track.id);
      let entry = accumulated.get(key);
      if (!entry) {
        entry = { track, contributions: [], total: 0 };
        accumulated.set(key, entry);
      }
      const contribution = (result.score / maximum) * weight;
      entry.contributions.push({
        methodId: method.id,
        name: method.name,
        color: method.color,
        contribution,
        raw: result.score,
      });
      entry.total += contribution;
    }
  }

  const tracks = [...accumulated.values()]
    .map((entry) => {
      const strongest = entry.contributions.reduce(
        (best, item) => (item.contribution > best.contribution ? item : best),
        entry.contributions[0],
      );
      return {
        ...entry,
        score: Math.round((entry.total / totalWeight) * 100),
        coverage: entry.contributions.length,
        strongest,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.coverage - a.coverage ||
        (b.track.rank || 0) - (a.track.rank || 0),
    )
    .slice(0, 12);

  return { active, totalWeight, tracks };
}

function weightRow(method, weights, lang = "en") {
  const meta = DICT[lang]?.methods?.[method.id] || method;
  const name = meta.name || method.name;
  const value = Number(weights[method.id]) || 0;
  const inputId = `weight-${method.id}`;
  const ariaLabel = lang === "id" ? `Bobot ${name}` : `${name} weight`;
  return `
    <div class="weight-row">
      <label class="weight-row-top" for="${esc(inputId)}">
        <span>${esc(name)}</span>
        <strong>${value}%</strong>
      </label>
      <input
        id="${esc(inputId)}"
        type="range"
        min="0"
        max="100"
        step="5"
        value="${value}"
        data-weight-id="${esc(method.id)}"
        style="--method-color: ${esc(method.color)}"
        aria-label="${esc(ariaLabel)}"
        ${method.available ? "" : "disabled"}
      />
    </div>
  `;
}

function blendRow({ entry, index, state, activeCount }) {
  const lang = state.lang || "en";
  const liked = isLiked(state.likes, entry.track.id);
  const preview = Boolean(entry.track.preview);
  const total = entry.total || 1;
  const segments = entry.contributions
    .map(
      (item) => `
        <span
          style="--w: ${((item.contribution / total) * 100).toFixed(2)}%; --method-color: ${esc(item.color)}"
        ></span>
      `,
    )
    .join("");

  const strongestName = DICT[lang]?.methods?.[entry.strongest.methodId]?.name || entry.strongest.name;
  const coverageText = `${t("blend_active_of", lang, { coverage: entry.coverage, active: activeCount })} · ${t("blend_strongest", lang, { name: strongestName })}`;
  const playLabel = preview
    ? t("play_preview", lang, { title: entry.track.title, artist: entry.track.artist })
    : t("preview_unavailable", lang, { title: entry.track.title });
  const likeLabel = liked
    ? t("like_remove", lang, { title: entry.track.title })
    : t("like_save", lang, { title: entry.track.title });
  const seedLabel = t("seed_make", lang, { title: entry.track.title });
  const deezerLabel = `${t("open_deezer", lang)}: ${entry.track.title}`;
  const disliked = (state.dislikes || []).some((item) => String(item.id) === String(entry.track.id));
  const isFocus = String(state.focusId || "") === String(entry.track.id);
  const dislikeLabel = lang === "id"
    ? disliked ? `Batal tandai ${entry.track.title} kurang cocok` : `Tandai ${entry.track.title} kurang cocok`
    : disliked ? `Undo not-for-me for ${entry.track.title}` : `Mark ${entry.track.title} as not for me`;
  const focusLabel = lang === "id"
    ? isFocus ? `Hapus fokus ${entry.track.title}` : `Lebih seperti ${entry.track.title}`
    : isFocus ? `Clear focus ${entry.track.title}` : `More like ${entry.track.title}`;

  return `
    <li class="blend-row" data-track-id="${esc(entry.track.id)}">
      <span class="result-rank">${String(index + 1).padStart(2, "0")}</span>
      <button
        type="button"
        class="blend-cover"
        data-action="play-track"
        data-queue="blend"
        data-track-id="${esc(entry.track.id)}"
        aria-label="${esc(playLabel)}"
        ${preview ? "" : "disabled"}
      >
        <img src="${esc(coverOf(entry.track))}" alt="" width="48" height="48" loading="lazy" />
        ${preview ? icon("play") : ""}
      </button>
      <div class="blend-body">
        <div class="result-title-row">
          <p class="blend-title">${esc(entry.track.title)}</p>
          <span class="now-playing-eq" aria-hidden="true"><span></span><span></span><span></span></span>
          ${sourceBadges(entry.track, lang)}
        </div>
        <p class="blend-sub">${esc(subLine(entry.track))}</p>
        <div class="blend-bar" aria-hidden="true">${segments}</div>
        <p class="blend-coverage">${esc(coverageText)}</p>
        <div class="blend-actions">
          <button
            type="button"
            class="icon-button ${liked ? "is-liked" : ""}"
            data-action="like-track"
            data-track-id="${esc(entry.track.id)}"
            aria-pressed="${liked}"
            aria-label="${esc(likeLabel)}"
          >${icon("heart")}</button>
          <button
            type="button"
            class="icon-button ${disliked ? "is-disliked" : ""}"
            data-action="dislike-track"
            data-track-id="${esc(entry.track.id)}"
            aria-pressed="${disliked}"
            aria-label="${esc(dislikeLabel)}"
            title="${esc(dislikeLabel)}"
          >${icon("close")}</button>
          <button
            type="button"
            class="icon-button ${isFocus ? "is-focus" : ""}"
            data-action="focus-track"
            data-track-id="${esc(entry.track.id)}"
            aria-pressed="${isFocus}"
            aria-label="${esc(focusLabel)}"
            title="${esc(focusLabel)}"
          >${icon("target")}</button>
          <button
            type="button"
            class="icon-button"
            data-action="seed-track"
            data-track-id="${esc(entry.track.id)}"
            aria-label="${esc(seedLabel)}"
          >${icon("seed")}</button>
          <a
            class="icon-button"
            href="${esc(trackUrl(entry.track))}"
            target="_blank"
            rel="noopener"
            aria-label="${esc(deezerLabel)}"
          >${icon("external")}</a>
        </div>
      </div>
      <div class="blend-score">
        <strong>${entry.score}</strong>
        <span>${lang === "id" ? "skor racikan" : "blend score"}</span>
      </div>
    </li>
  `;
}

export function renderBlendResults(state, blend) {
  const lang = state.lang || "en";
  const tracksWord = lang === "id" ? "lagu" : "tracks";
  const activeWord = lang === "id" ? "metode aktif" : "active methods";
  const totalWeightWord = lang === "id" ? "total bobot" : "total weight";

  return `
    <div class="blend-results-head">
      <h3>${lang === "id" ? "Hasil racikan" : "Blend Results"}</h3>
      <p>${blend.tracks.length} ${tracksWord} · ${blend.active.length} ${activeWord} · ${totalWeightWord} ${blend.totalWeight}</p>
    </div>
    ${
      blend.tracks.length === 0
        ? `
          <div class="state-card">
            <h3>${lang === "id" ? "Semua bobot nol." : "All weights are zero."}</h3>
            <p>${lang === "id" ? "Naikkan minimal satu bobot, atau pakai preset Seimbang untuk mulai dari porsi yang wajar." : "Increase at least one weight, or pick a preset to get started."}</p>
            <div class="state-actions">
              <button type="button" class="primary-button" data-action="apply-preset" data-preset="balanced">
                ${lang === "id" ? "Pakai bobot seimbang" : "Use Balanced weights"}
              </button>
            </div>
          </div>
        `
        : `
          <ol class="blend-list">
            ${blend.tracks
              .map((entry, index) => blendRow({ entry, index, state, activeCount: blend.active.length }))
              .join("")}
          </ol>
          <div class="blend-legend">
            ${blend.active
              .map(
                (method) => {
                  const meta = DICT[lang]?.methods?.[method.id] || method;
                  return `
                  <span style="--method-color: ${esc(method.color)}">
                    <i aria-hidden="true"></i>${esc(meta.name || method.name)}
                  </span>
                `;
                },
              )
              .join("")}
          </div>
        `
    }
  `;
}

export function renderBlend(state, blend) {
  const lang = state.lang || "en";
  const weights = state.weights;
  return `
    <div class="blend-layout">
      <div class="blend-controls">
        <h3>${lang === "id" ? "Bobot metode" : "Method Weights"}</h3>
        <div class="blend-presets" role="group" aria-label="${lang === "id" ? "Preset bobot" : "Weight presets"}">
          ${state.presets
            .map(
              (preset) => `
                <button
                  type="button"
                  class="preset-button"
                  data-action="apply-preset"
                  data-preset="${esc(preset.id)}"
                  aria-pressed="${isPresetActive(preset, weights)}"
                  title="${esc(preset.note)}"
                >${esc(preset.name)}</button>
              `,
            )
            .join("")}
        </div>
        ${state.lab.methods.map((method) => weightRow(method, weights, lang)).join("")}
        <p class="weight-note">
          ${lang === "id"
            ? "Bobot tidak harus berjumlah 100. Skor dihitung dari rata-rata berbobot setelah tiap metode dinormalisasi. Lagu yang tidak masuk 12 besar sebuah metode dihitung nol dari metode itu."
            : "Weights do not need to sum to 100. Scores are calculated as a weighted average after each method is normalized. Songs not in a method's top 12 contribute zero from that method."}
        </p>
      </div>

      <div id="blend-results">
        ${renderBlendResults(state, blend)}
      </div>
    </div>
  `;
}

export function renderCompare(state) {
  const lang = state.lang || "en";
  const selected = state.compare
    .map((id) => state.lab.methods.find((method) => method.id === id))
    .filter((method) => method && method.available);
  const selectedIds = new Set(selected.map((method) => method.id));
  const map = trackMap(state.lab);

  const controls = state.lab.methods
    .map((method) => {
      const meta = DICT[lang]?.methods?.[method.id] || method;
      const isSelected = selectedIds.has(method.id);
      const atLimit = selected.length >= 3 && !isSelected;
      const disabled = !method.available || atLimit;
      const limitTitle = lang === "id"
        ? "Maksimal tiga metode. Matikan salah satu dulu."
        : "Maximum 3 methods. Deselect one first.";
      const unavailTitle = lang === "id"
        ? (method.note || "Metode ini belum tersedia.")
        : (method.note ? translateReason(method.note, lang) : "Method not available.");
      return `
        <button
          type="button"
          class="method-toggle"
          data-action="toggle-compare"
          data-method="${esc(method.id)}"
          aria-pressed="${isSelected}"
          style="--method-color: ${esc(method.color)}"
          ${disabled ? "disabled" : ""}
          title="${!method.available ? esc(unavailTitle) : atLimit ? esc(limitTitle) : esc(meta.short || method.short)}"
        >${esc(meta.name || method.name)}</button>
      `;
    })
    .join("");

  let summary = `
    <p class="compare-summary">${t("compare_intro", lang)}</p>
  `;
  let grid = "";

  if (selected.length >= 2) {
    const sets = new Map(selected.map((method) => [method.id, topSet(method)]));
    const counts = new Map();
    for (const set of sets.values()) {
      for (const id of set) counts.set(id, (counts.get(id) || 0) + 1);
    }
    const shared = [...counts.entries()]
      .filter(([, count]) => count >= 2)
      .map(([id, count]) => ({ track: map.get(id), count }))
      .filter((item) => item.track)
      .sort((a, b) => b.count - a.count || a.track.title.localeCompare(b.track.title, lang));

    if (shared.length) {
      const top = shared[0];
      const summaryText = t("compare_shared_summary", lang, { count: shared.length });
      const topText = t("compare_shared_top", lang, { title: top.track.title, count: top.count });
      summary = `
        <p class="compare-summary">
          ${summaryText} ${topText}
        </p>
      `;
    } else {
      summary = `
        <p class="compare-summary">
          ${t("compare_no_shared", lang)}
        </p>
      `;
    }

    grid = `
      <div class="compare-grid">
        ${selected
          .map((method) => {
            const meta = DICT[lang]?.methods?.[method.id] || method;
            const rows = method.results
              .slice(0, 8)
              .map((result) => ({ result, track: map.get(String(result.trackId)) }))
              .filter((item) => item.track);
            const resultsWord = lang === "id" ? "hasil" : "results";
            return `
              <div class="compare-col" style="--method-color: ${esc(method.color)}">
                <div class="compare-col-head">
                  <h3>${esc(meta.name || method.name)}</h3>
                  <p>${esc(meta.short || method.short)} · ${method.results.length} ${resultsWord}</p>
                </div>
                ${
                  rows.length
                    ? `
                      <ul class="compare-list">
                        ${rows
                          .map(({ result, track }) => {
                            const others = selected.filter(
                              (other) => other.id !== method.id && sets.get(other.id).has(String(track.id)),
                            );
                            const otherNames = others.map((other) => DICT[lang]?.methods?.[other.id]?.name || other.name).join(", ");
                            const sharedText = others.length
                              ? others.length === selected.length - 1
                                ? t("compare_all_methods", lang)
                                : t("compare_also_in", lang, { methods: otherNames })
                              : "";
                            const playLabel = track.preview
                              ? t("play_preview", lang, { title: track.title, artist: track.artist })
                              : t("preview_unavailable", lang, { title: track.title });
                            return `
                              <li class="compare-row" data-track-id="${esc(track.id)}">
                                <button
                                  type="button"
                                  class="compare-cover"
                                  data-action="play-track"
                                  data-queue="compare"
                                  data-method="${esc(method.id)}"
                                  data-track-id="${esc(track.id)}"
                                  aria-label="${esc(playLabel)}"
                                  ${track.preview ? "" : "disabled"}
                                >
                                  <img src="${esc(coverOf(track))}" alt="" width="38" height="38" loading="lazy" />
                                  ${track.preview ? icon("play") : ""}
                                </button>
                                <div class="compare-body">
                                  <div class="result-title-row">
                                    <p class="compare-title">${esc(track.title)}</p>
                                    <span class="now-playing-eq" aria-hidden="true"><span></span><span></span><span></span></span>
                                    ${sourceBadges(track, lang)}
                                  </div>
                                  <p class="compare-sub">${esc(track.artist)}</p>
                                  ${sharedText ? `<p class="compare-shared">${esc(sharedText)}</p>` : ""}
                                </div>
                                <span class="compare-score">${result.score}</span>
                              </li>
                            `;
                          })
                          .join("")}
                      </ul>
                    `
                    : `<p class="compare-empty">${t("compare_empty_col", lang)}</p>`
                }
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  return `
    <div class="compare-controls" role="group" aria-label="${lang === "id" ? "Metode yang dibandingkan" : "Compared methods"}">${controls}</div>
    <p class="compare-hint">
      ${lang === "id"
        ? `${selected.length} dari 3 metode dipilih. Pilih 2 atau 3 metode. Angka di kanan adalah skor asli tiap metode.`
        : `${selected.length} of 3 methods selected. Choose 2 or 3 methods. Numbers on the right are raw method scores.`}
    </p>
    ${summary}
    ${grid}
  `;
}

export function renderLoading(lang = "en") {
  return `
    <div class="state-card lab-loading" aria-busy="true">
      <span class="spinner" aria-hidden="true"></span>
      <p>${lang === "id"
        ? "Membaca kandidat, BPM, album, dan graph artis. Proses pertama biasanya 8 sampai 15 detik, tergantung respons Deezer."
        : "Analyzing candidates, BPM, album metadata, and artist graphs. Initial calculation usually takes 8 to 15 seconds."}</p>
      <div class="loading-rows">
        ${Array.from({ length: 5 }, () => `
          <div class="loading-row">
            <div class="skeleton skeleton-line" style="width: 12px"></div>
            <div class="skeleton skeleton-cover"></div>
            <div>
              <div class="skeleton skeleton-line wide"></div>
              <div class="skeleton skeleton-line"></div>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

export function renderError(message, { canRetry = true, lang = "en" } = {}) {
  return `
    <div class="state-card">
      <h3>${lang === "id" ? "Lab tidak bisa disusun." : "Unable to build lab."}</h3>
      <p>${esc(message || (lang === "id" ? "Deezer tidak merespons. Coba lagi sebentar." : "Deezer did not respond. Please try again in a moment."))}</p>
      <div class="state-actions">
        ${canRetry ? `<button type="button" class="primary-button" data-action="retry-lab">${lang === "id" ? "Coba lagi" : "Retry"}</button>` : ""}
        <button type="button" class="text-button" data-action="focus-search">${lang === "id" ? "Ganti lagu" : "Change track"}</button>
      </div>
    </div>
  `;
}

export function compareTracks(state, methodId) {
  const method = state.lab?.methods.find((item) => item.id === methodId);
  const map = trackMap(state.lab);
  return (method?.results || [])
    .slice(0, 8)
    .map((result) => map.get(String(result.trackId)))
    .filter(Boolean);
}

export function recoTracks(state) {
  const map = trackMap(state.lab);
  if (focusActive(state)) {
    return (state.lab.focus.results || [])
      .map((result) => map.get(String(result.trackId)))
      .filter(Boolean);
  }
  const method = state.lab?.methods.find((item) => item.id === state.method);
  return (method?.results || [])
    .map((result) => map.get(String(result.trackId)))
    .filter(Boolean);
}
