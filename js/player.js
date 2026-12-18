import { COVER_PLACEHOLDER, REDUCED_MOTION, formatDuration, safeUrl, loadVolume, saveVolume } from "./state.js";

export function createPlayer({ notify = () => {}, getLang = () => document.documentElement.lang || "en" } = {}) {
  const els = {
    root: document.getElementById("player"),
    cover: document.getElementById("player-cover"),
    title: document.getElementById("player-title"),
    artist: document.getElementById("player-artist"),
    prev: document.getElementById("player-prev"),
    toggle: document.getElementById("player-toggle"),
    next: document.getElementById("player-next"),
    time: document.getElementById("player-time"),
    progress: document.getElementById("player-progress"),
    duration: document.getElementById("player-duration"),
    deezer: document.getElementById("player-deezer"),
    close: document.getElementById("player-close"),
    canvas: document.getElementById("player-visualizer"),
    volumeWrap: document.getElementById("player-volume-wrap"),
    volumeBtn: document.getElementById("player-volume-btn"),
    volumeSlider: document.getElementById("player-volume-slider"),
  };

  const audio = new Audio();
  audio.preload = "none";
  audio.crossOrigin = "anonymous";

  let initialVolume = loadVolume();
  audio.volume = initialVolume;
  let lastNonZeroVolume = initialVolume > 0 ? initialVolume : 0.85;

  let queue = [];
  let index = -1;
  let current = null;
  let audioContext = null;
  let analyser = null;
  let frequency = null;
  let animation = 0;
  let seeking = false;
  let drawing = false;

  function hasPreview(track) {
    return Boolean(track?.preview);
  }

  function findPlayable(from, direction) {
    if (!queue.length) return -1;
    for (let step = 1; step <= queue.length; step += 1) {
      const candidate = (from + direction * step + queue.length * 2) % queue.length;
      if (hasPreview(queue[candidate])) return candidate;
    }
    return -1;
  }

  function mediaArtwork(track) {
    const url = safeUrl(track?.cover);
    if (!url || url.startsWith("data:")) return [];
    return [{ src: url, sizes: "512x512", type: "image/jpeg" }];
  }

  function setMediaSession(track) {
    if (!("mediaSession" in navigator) || !track) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title || "",
        artist: track.artist || "",
        album: track.album || "",
        artwork: mediaArtwork(track),
      });
    } catch {
      // Media Session tidak wajib. Pemutar tetap jalan tanpanya.
    }
  }

  function syncRows() {
    const playing = Boolean(current) && !audio.paused;
    const isId = getLang() === "id";
    document
      .querySelectorAll(".result-row[data-track-id], .blend-row[data-track-id], .compare-row[data-track-id]")
      .forEach((row) => {
        const active = playing && String(row.dataset.trackId) === String(current.id);
        row.classList.toggle("is-playing", active);
      });
    document.querySelectorAll('[data-action="play-track"]').forEach((button) => {
      if (button.disabled) return;
      const active = playing && String(button.dataset.trackId) === String(current.id);
      if (button.classList.contains("seed-play")) {
        button.textContent = active
          ? (isId ? "Jeda preview" : "Pause preview")
          : (isId ? "Putar preview" : "Play preview");
      }
      const label = button.getAttribute("aria-label");
      if (!label) return;
      if (active) {
        button.setAttribute(
          "aria-label",
          label.replace(/^Putar preview/, "Jeda preview").replace(/^Play preview/, "Pause preview"),
        );
      } else {
        button.setAttribute(
          "aria-label",
          label.replace(/^Jeda preview/, "Putar preview").replace(/^Pause preview/, "Play preview"),
        );
      }
    });
  }

  function syncToggle() {
    const playing = !audio.paused;
    const isId = getLang() === "id";
    els.toggle.classList.toggle("is-playing", playing);
    els.toggle.setAttribute("aria-label", playing ? (isId ? "Jeda preview" : "Pause preview") : (isId ? "Putar preview" : "Play preview"));
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.playbackState = playing ? "playing" : "paused";
      } catch {
        // Abaikan kalau browser tidak mendukung status ini.
      }
    }
    syncRows();
  }

  function syncVolumeUI() {
    if (!els.volumeSlider || !els.volumeWrap) return;
    const isMuted = audio.muted || audio.volume === 0;
    els.volumeWrap.classList.toggle("is-muted", isMuted);
    els.volumeWrap.classList.toggle("is-low", !isMuted && audio.volume < 0.5);
    if (!audio.muted) {
      els.volumeSlider.value = String(audio.volume);
    } else {
      els.volumeSlider.value = "0";
    }
    const isId = getLang() === "id";
    const percent = isMuted ? 0 : Math.round(audio.volume * 100);
    const label = isMuted
      ? (isId ? "Bunyikan audio" : "Unmute audio")
      : (isId ? `Bisukan audio (saat ini ${percent}%)` : `Mute audio (currently ${percent}%)`);
    els.volumeBtn?.setAttribute("aria-label", label);
    els.volumeBtn?.setAttribute("title", label);
    els.volumeSlider?.setAttribute("aria-label", isId ? `Volume (${percent}%)` : `Volume (${percent}%)`);
  }

  function updateTimes() {
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30;
    els.duration.textContent = formatDuration(duration);
    els.progress.max = String(duration);
    if (!seeking) {
      els.progress.value = String(Math.min(audio.currentTime || 0, duration));
      els.time.textContent = formatDuration(audio.currentTime || 0);
    }
    const current = Number(els.progress.value) || 0;
    const isId = getLang() === "id";
    els.progress.setAttribute(
      "aria-valuetext",
      isId
        ? `${formatDuration(current)} dari ${formatDuration(duration)}`
        : `${formatDuration(current)} of ${formatDuration(duration)}`,
    );
  }

  function ensureGraph() {
    if (audioContext) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {
      els.canvas.hidden = true;
      return;
    }
    try {
      audioContext = new Context();
      const source = audioContext.createMediaElementSource(audio);
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.82;
      source.connect(analyser);
      analyser.connect(audioContext.destination);
      frequency = new Uint8Array(analyser.frequencyBinCount);
    } catch {
      audioContext = null;
      analyser = null;
      els.canvas.hidden = true;
    }
  }

  function drawFrame() {
    if (!els.canvas || els.canvas.hidden) return;
    const canvas = els.canvas;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(120 * ratio)) {
      canvas.width = Math.round(120 * ratio);
      canvas.height = Math.round(36 * ratio);
    }
    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, 120, 36);

    const isPlaying = !audio.paused && audio.currentTime > 0;
    let hasAudioData = false;
    if (analyser && frequency) {
      analyser.getByteFrequencyData(frequency);
      for (let i = 0; i < 18; i += 1) {
        if (frequency[i] > 10) {
          hasAudioData = true;
          break;
        }
      }
    }

    if (!isPlaying && !hasAudioData) {
      context.fillStyle = "rgba(109, 211, 247, 0.2)";
      context.fillRect(0, 17, 120, 1.5);
      return;
    }

    const bars = 18;
    const gap = 2.5;
    const width = (120 - gap * (bars - 1)) / bars;
    const time = performance.now() * 0.006;

    const grad = context.createLinearGradient(0, 36, 0, 6);
    grad.addColorStop(0, "rgba(109, 211, 247, 0.45)");
    grad.addColorStop(0.6, "rgba(220, 208, 255, 0.85)");
    grad.addColorStop(1, "#6dd3f7");
    context.fillStyle = grad;

    for (let bar = 0; bar < bars; bar += 1) {
      let value = 0.08;
      if (hasAudioData) {
        value = frequency[bar] / 255;
      } else if (isPlaying) {
        const b = bar / bars;
        const wave1 = Math.sin(time * 2.2 + bar * 0.55);
        const wave2 = Math.cos(time * 3.4 - bar * 0.35);
        const wave3 = Math.sin(time * 1.5 + bar * 0.85);
        const raw = wave1 * 0.45 + wave2 * 0.35 + wave3 * 0.2 + 0.5;
        const bell = Math.sin(Math.PI * b);
        value = Math.max(0.1, Math.min(1.0, raw * (0.45 + 0.55 * bell)));
      }

      const height = Math.max(3, Math.min(32, value * 32));
      const x = bar * (width + gap);
      const y = 35 - height;

      context.beginPath();
      if (context.roundRect) {
        context.roundRect(x, y, width, height, [2, 2, 0, 0]);
      } else {
        context.rect(x, y, width, height);
      }
      context.fill();

      if (height > 8 && isPlaying) {
        context.fillStyle = "#ffffff";
        context.fillRect(x + (width - 1.5) / 2, Math.max(1, y - 2.5), 1.5, 1.5);
        context.fillStyle = grad;
      }
    }
  }

  function loop() {
    drawFrame();
    if (!audio.paused) animation = requestAnimationFrame(loop);
  }

  function startDrawing() {
    if (drawing) return;
    drawing = true;
    if (REDUCED_MOTION) {
      drawFrame();
      return;
    }
    cancelAnimationFrame(animation);
    animation = requestAnimationFrame(loop);
  }

  function stopDrawing() {
    drawing = false;
    cancelAnimationFrame(animation);
  }

  function resetProgress() {
    els.progress.value = "0";
    els.time.textContent = "0:00";
    els.duration.textContent = "0:30";
    els.progress.max = "30";
  }

  function updateTrackUI(track) {
    els.root.hidden = false;
    document.body.classList.add("has-player");
    els.cover.src = safeUrl(track.cover) || COVER_PLACEHOLDER;
    els.cover.alt = "";
    els.title.textContent = track.title || "Tanpa judul";
    els.artist.textContent = track.artist || "Artis tidak dikenal";
    const url = safeUrl(track.deezerUrl) || `https://www.deezer.com/track/${track.id}`;
    els.deezer.href = url;
    resetProgress();
    setMediaSession(track);
  }

  function fail(message) {
    els.toggle.disabled = false;
    syncToggle();
    notify(message);
  }

  function playIndex(target) {
    const track = queue[target];
    if (!track) return;
    const isId = getLang() === "id";
    if (!hasPreview(track)) {
      const next = findPlayable(target, 1);
      if (next >= 0 && next !== target) return playIndex(next);
      notify(isId ? "Lagu ini tidak punya preview dari Deezer." : "This track has no audio preview.");
      return;
    }

    index = target;
    current = track;
    updateTrackUI(track);
    ensureGraph();
    if (audioContext?.state === "suspended") {
      audioContext.resume().catch(() => {});
    }
    els.toggle.disabled = true;
    const isStatic =
      typeof window !== "undefined" &&
      (window.location.hostname.endsWith("github.io") ||
        window.location.protocol === "file:");
    audio.src =
      isStatic && track.preview
        ? track.preview
        : `/api/audio/${encodeURIComponent(track.id)}?lang=${isId ? "id" : "en"}&t=${Date.now()}`;
    const promise = audio.play();
    if (promise?.catch) {
      promise.catch(() => {
        // Fallback to direct Deezer CDN preview URL if proxy initial play fails
        if (track.preview && audio.src !== track.preview) {
          audio.src = track.preview;
          audio.play().catch(() => {
            if (current?.id === track.id) {
              fail(isId ? "Preview tidak bisa diputar. Coba lagu lain atau ulangi sebentar lagi." : "Unable to play preview. Please try another song or retry shortly.");
            }
          });
          return;
        }
        if (current?.id === track.id) {
          fail(isId ? "Preview tidak bisa diputar. Coba lagu lain atau ulangi sebentar lagi." : "Unable to play preview. Please try another song or retry shortly.");
        }
      });
    }
  }

  audio.addEventListener("playing", () => {
    els.toggle.disabled = false;
    syncToggle();
    startDrawing();
  });

  audio.addEventListener("pause", () => {
    stopDrawing();
    syncToggle();
  });

  audio.addEventListener("canplay", () => {
    els.toggle.disabled = false;
    updateTimes();
  });

  audio.addEventListener("loadedmetadata", updateTimes);
  audio.addEventListener("durationchange", updateTimes);

  audio.addEventListener("timeupdate", () => {
    updateTimes();
  });

  audio.addEventListener("ended", () => {
    const next = findPlayable(index, 1);
    if (next >= 0 && next !== index) {
      playIndex(next);
    } else {
      els.progress.value = els.progress.max;
      els.time.textContent = els.duration.textContent;
      syncToggle();
    }
  });

  audio.addEventListener("error", () => {
    if (!current) return;
    const isId = getLang() === "id";
    // If proxy failed and track has a direct preview URL, fallback once
    if (current.preview && audio.src !== current.preview) {
      audio.src = current.preview;
      audio.play().catch(() => {
        audio.pause();
        els.toggle.disabled = false;
        syncToggle();
        resetProgress();
        notify(isId ? "Preview dari Deezer gagal dimuat. Coba lagu lain." : "Preview failed to load. Please try another song.");
      });
      return;
    }
    audio.pause();
    els.toggle.disabled = false;
    syncToggle();
    resetProgress();
    notify(isId ? "Preview dari Deezer gagal dimuat. Coba lagu lain." : "Preview failed to load. Please try another song.");
  });

  els.toggle.addEventListener("click", () => {
    if (!current) return;
    const isId = getLang() === "id";
    if (audio.paused) {
      if (audio.error && index >= 0) {
        playIndex(index);
        return;
      }
      audio.play().catch(() => fail(isId ? "Preview tidak bisa diputar sekarang." : "Preview cannot be played right now."));
    } else {
      audio.pause();
    }
  });

  els.prev.addEventListener("click", () => {
    if (!queue.length) return;
    const target = findPlayable(index, -1);
    if (target >= 0) playIndex(target);
  });

  els.next.addEventListener("click", () => {
    if (!queue.length) return;
    const target = findPlayable(index, 1);
    if (target >= 0) playIndex(target);
  });

  els.progress.addEventListener("input", () => {
    seeking = true;
    const value = Number(els.progress.value) || 0;
    els.time.textContent = formatDuration(value);
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30;
    const isId = getLang() === "id";
    els.progress.setAttribute(
      "aria-valuetext",
      isId
        ? `${formatDuration(value)} dari ${formatDuration(duration)}`
        : `${formatDuration(value)} of ${formatDuration(duration)}`,
    );
  });

  els.progress.addEventListener("change", () => {
    seeking = false;
    if (!current) return;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30;
    audio.currentTime = Math.max(0, Math.min(duration, Number(els.progress.value) || 0));
    updateTimes();
  });

  els.volumeSlider?.addEventListener("input", () => {
    const val = Number(els.volumeSlider.value);
    audio.muted = false;
    audio.volume = Math.max(0, Math.min(1, val));
    if (audio.volume > 0) lastNonZeroVolume = audio.volume;
    saveVolume(audio.volume);
    syncVolumeUI();
  });

  els.volumeBtn?.addEventListener("click", () => {
    if (audio.muted || audio.volume === 0) {
      audio.muted = false;
      audio.volume = lastNonZeroVolume > 0 ? lastNonZeroVolume : 0.85;
    } else {
      lastNonZeroVolume = audio.volume;
      audio.muted = true;
    }
    saveVolume(audio.muted ? 0 : audio.volume);
    syncVolumeUI();
  });

  // Initial volume sync
  syncVolumeUI();

  els.close.addEventListener("click", () => {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    current = null;
    queue = [];
    index = -1;
    stopDrawing();
    els.root.hidden = true;
    document.body.classList.remove("has-player");
    if (els.canvas) {
      const context = els.canvas.getContext("2d");
      context?.clearRect(0, 0, els.canvas.width, els.canvas.height);
    }
    syncRows();
  });

  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", () => audio.play());
      navigator.mediaSession.setActionHandler("pause", () => audio.pause());
      navigator.mediaSession.setActionHandler("previoustrack", () => els.prev.click());
      navigator.mediaSession.setActionHandler("nexttrack", () => els.next.click());
    } catch {
      // Sebagian browser hanya mendukung sebagian aksi. Tidak masalah.
    }
  }

  return {
    playQueue(tracks, trackId) {
      const isId = getLang() === "id";
      const list = Array.isArray(tracks) ? tracks.filter((track) => track && track.id) : [];
      if (!list.length) {
        notify(isId ? "Tidak ada lagu dengan preview di daftar ini." : "No tracks with audio previews in this list.");
        return;
      }
      const start = Math.max(
        0,
        list.findIndex((track) => String(track.id) === String(trackId)),
      );
      if (current && String(current.id) === String(trackId) && list[start]) {
        if (audio.paused) {
          if (audio.error) {
            playIndex(start);
            return;
          }
          audio.play().catch(() => fail(isId ? "Preview tidak bisa diputar sekarang." : "Preview cannot be played right now."));
        } else {
          audio.pause();
        }
        return;
      }
      queue = list;
      if (!hasPreview(queue[start])) {
        const next = findPlayable(start, 1);
        if (next < 0) {
          notify(isId ? "Daftar ini tidak punya preview yang bisa diputar." : "This list has no playable previews.");
          return;
        }
        playIndex(next);
        return;
      }
      playIndex(start);
    },
    close() {
      els.close.click();
    },
    sync() {
      syncRows();
      syncVolumeUI();
    },
    toggleMute() {
      els.volumeBtn?.click();
    },
    setVolume(delta) {
      audio.muted = false;
      audio.volume = Math.max(0, Math.min(1, Math.round((audio.volume + delta) * 100) / 100));
      if (audio.volume > 0) lastNonZeroVolume = audio.volume;
      saveVolume(audio.volume);
      syncVolumeUI();
      const isId = getLang() === "id";
      const percent = Math.round(audio.volume * 100);
      notify(isId ? `Volume suara: ${percent}%` : `Audio volume: ${percent}%`);
    },
    get volume() {
      return audio.muted ? 0 : audio.volume;
    },
    get current() {
      return current;
    },
  };
}
