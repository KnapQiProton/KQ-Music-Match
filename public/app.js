import {
  METHOD_IDS,
  METHOD_INFO,
  PRESETS,
  REDUCED_MOTION,
  VIEWS,
  clamp,
  getChart,
  getLab,
  getMethodInfo,
  getPresets,
  getSeed,
  likeFromTrack,
  loadDislikes,
  loadHiddenArtists,
  loadHistory,
  loadLang,
  loadLikes,
  loadMethod,
  loadTheme,
  loadWeights,
  saveDislikes,
  saveHiddenArtists,
  saveHistory,
  saveLang,
  saveLikes,
  saveMethod,
  saveTheme,
  saveWeights,
  searchTracks,
  t,
  translateReason,
  DICT,
} from "./js/state.js";
import { fetchMe, login as authLogin, register as authRegister, logout as authLogout, syncUserData, getUser, MIN_PASSWORD_LENGTH } from "./js/auth.js";
import {
  renderCollection,
  renderHeroCard,
  renderHeroError,
  renderQuickSeeds,
  renderSearchState,
  renderSeedError,
  renderSeedLoading,
  renderSeedPanel,
} from "./js/ui.js";
import {
  compareTracks,
  computeBlend,
  recoTracks,
  renderBlend,
  renderBlendResults,
  renderCompare,
  renderError,
  renderLoading,
  renderReco,
} from "./js/views.js";
import { createPlayer } from "./js/player.js";

const dom = {
  searchForm: document.getElementById("search-form"),
  searchInput: document.getElementById("search-input"),
  searchClear: document.querySelector("[data-action='clear-search']"),
  searchResults: document.getElementById("search-results"),
  algorithmChips: document.getElementById("algorithm-chips"),
  algorithmReads: document.getElementById("algorithm-reads-text"),
  heroCard: document.getElementById("seed-of-day"),
  quickSeeds: document.getElementById("quick-seeds"),
  quickList: document.getElementById("quick-list"),
  emptyLab: document.getElementById("empty-lab"),
  workspace: document.getElementById("workspace"),
  workspaceTitle: document.getElementById("workspace-title"),
  waveButton: document.querySelector("[data-action='refresh-wave']"),
  waveLabel: document.getElementById("wave-button-label"),
  waveStatus: document.getElementById("wave-status"),
  seedPanel: document.getElementById("seed-panel"),
  labContent: document.getElementById("lab-content"),
  viewTabs: document.querySelector(".view-tabs"),
  collectionDialog: document.getElementById("collection-dialog"),
  collectionBody: document.getElementById("collection-body"),
  toast: document.getElementById("toast"),
  themeToggle: document.querySelector("[data-action='toggle-theme']"),
  langToggle: document.querySelector("[data-action='toggle-lang']"),
  langLabel: document.getElementById("lang-current-label"),
  likeCounts: [...document.querySelectorAll("[data-like-count]")],
  methodList: document.getElementById("method-list"),
  methodsEyebrow: document.getElementById("methods-eyebrow"),
  methodsTitle: document.getElementById("methods-title"),
  methodsDesc: document.getElementById("methods-desc"),
  methodsScoreNote: document.getElementById("methods-score-note"),
  collectionEyebrow: document.getElementById("collection-eyebrow"),
  collectionTitle: document.getElementById("collection-title"),
  collectionCloseBtn: document.getElementById("collection-close-btn"),
  player: document.getElementById("player"),
  playerPrev: document.getElementById("player-prev"),
  playerNext: document.getElementById("player-next"),
  playerClose: document.getElementById("player-close"),
  playerProgress: document.getElementById("player-progress"),
  playerVolumeBtn: document.getElementById("player-volume-btn"),
  playerVolumeSlider: document.getElementById("player-volume-slider"),
  authDialog: document.getElementById("auth-dialog"),
  navAuthBtn: document.getElementById("nav-auth-btn"),
  navAuthLabel: document.getElementById("nav-auth-label"),
  navAuthIcon: document.getElementById("nav-auth-icon"),
  userAvatarBadge: document.getElementById("user-avatar-badge"),
  userMenuDropdown: document.getElementById("user-menu-dropdown"),
  userAvatar: document.getElementById("user-avatar"),
  userDisplayName: document.getElementById("user-display-name"),
  userEmail: document.getElementById("user-email"),
  userSyncText: document.getElementById("user-sync-text"),
  loginForm: document.getElementById("login-form"),
  registerForm: document.getElementById("register-form"),
  loginError: document.getElementById("login-error"),
  registerError: document.getElementById("register-error"),
  loginIdentInput: document.getElementById("login-ident"),
  loginPasswordInput: document.getElementById("login-password"),
  loginIdentError: document.getElementById("login-ident-error"),
  loginPassError: document.getElementById("login-pass-error"),
  regUsernameInput: document.getElementById("reg-username"),
  regEmailInput: document.getElementById("reg-email"),
  regDisplayInput: document.getElementById("reg-display"),
  regPasswordInput: document.getElementById("reg-password"),
  regUserError: document.getElementById("reg-user-error"),
  regEmailError: document.getElementById("reg-email-error"),
  regDisplayError: document.getElementById("reg-display-error"),
  regPassError: document.getElementById("reg-pass-error"),
  authTabLogin: document.getElementById("auth-tab-login"),
  authTabRegister: document.getElementById("auth-tab-register"),
  authDialogTitle: document.getElementById("auth-dialog-title"),
};

const state = {
  user: null,
  lang: loadLang(),
  seedId: null,
  seed: null,
  lab: null,
  view: "reco",
  method: "sonic",
  wave: 0,
  waveCount: 1,
  compare: [],
  weights: loadWeights(),
  likes: loadLikes(),
  dislikes: loadDislikes(),
  hiddenArtists: loadHiddenArtists(),
  focusId: null,
  openParts: new Set(),
  prefetch: { key: null, promise: null, timer: 0 },
  history: loadHistory(),
  presets: getPresets(loadLang()),
  methodInfo: getMethodInfo(loadLang()),
  chart: [],
  chartIndex: 0,
  lastBlend: null,
  load: { token: 0, controller: null, loading: false, error: null },
  refresh: { token: 0, controller: null, loading: false },
  taste: { timer: 0, controller: null, seq: 0 },
  search: { q: "", results: [], active: -1, status: "idle", error: "", timer: 0, seq: 0, controller: null },
};

let toastTimer = 0;

function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    dom.toast.classList.remove("is-visible");
  }, 2800);
}

const player = createPlayer({ notify: showToast, getLang: () => state.lang });

function applyTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  const dark = next === "dark";
  document.documentElement.dataset.theme = next;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#0a1a2f" : "#eaf7fa");
  if (dom.themeToggle) {
    dom.themeToggle.setAttribute("aria-pressed", String(dark));
    dom.themeToggle.title = dark
      ? (state.lang === "id" ? "Mode gelap aktif. Klik untuk mode terang." : "Dark mode active. Click for light mode.")
      : (state.lang === "id" ? "Mode terang aktif. Klik untuk mode gelap." : "Light mode active. Click for dark mode.");
  }
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  applyTheme(next);
  saveTheme(next);
}

function renderMethodsList(lang = state.lang) {
  if (!dom.methodList) return;
  const methods = DICT[lang]?.methods || DICT.en.methods;
  const ids = METHOD_IDS;
  dom.methodList.innerHTML = ids
    .map((id, index) => {
      const m = methods[id];
      const order = String(index + 1).padStart(2, "0");
      const isOpen = index === 0 ? "open" : "";
      return `
        <details class="method" ${isOpen}>
          <summary>
            <span class="method-order">${order}</span>
            <span class="method-name">${m.name}</span>
            <span class="method-short">${m.short}</span>
            <svg class="method-chevron" aria-hidden="true"><use href="#i-chevron"></use></svg>
          </summary>
          <div class="method-body">
            <p>${m.desc}</p>
            <dl class="method-facts">
              <div><dt>${t("formula_label", lang)}</dt><dd><code>${m.formula}</code></dd></div>
              <div><dt>${t("blind_label", lang)}</dt><dd>${m.blind}</dd></div>
            </dl>
            <button type="button" class="text-button" data-action="try-method" data-method="${id}">
              ${t("btn_try_method", lang)}
            </button>
          </div>
        </details>
      `;
    })
    .join("");
}

function applyLang(lang) {
  const next = lang === "id" ? "id" : "en";
  state.lang = next;
  saveLang(next);
  document.documentElement.lang = next;
  document.title = next === "id"
    ? "KQ Music Match: Lab kemiripan musik dengan tujuh metode rekomendasi"
    : "KQ Music Match: Music similarity lab with seven recommendation methods";

  state.presets = getPresets(next);
  state.methodInfo = getMethodInfo(next);

  // Nav
  const skipLink = document.getElementById("skip-link");
  if (skipLink) skipLink.textContent = next === "id" ? "Langsung ke konten" : "Skip to main content";
  const brandLink = document.querySelector(".brand");
  if (brandLink) brandLink.setAttribute("aria-label", next === "id" ? "KQ Music Match, ke bagian lab" : "KQ Music Match, go to laboratory");
  const siteNav = document.querySelector(".site-nav");
  if (siteNav) siteNav.setAttribute("aria-label", next === "id" ? "Navigasi utama" : "Main navigation");
  const searchResults = document.getElementById("search-results");
  if (searchResults) searchResults.setAttribute("aria-label", next === "id" ? "Hasil pencarian" : "Search results");
  const seedPanelEl = document.getElementById("seed-panel");
  if (seedPanelEl) seedPanelEl.setAttribute("aria-label", next === "id" ? "Lagu seed" : "Seed track profile");
  const viewTabsEl = document.querySelector(".view-tabs");
  if (viewTabsEl) viewTabsEl.setAttribute("aria-label", next === "id" ? "Tampilan hasil" : "Result views");

  const navLab = document.getElementById("nav-link-lab");
  if (navLab) navLab.textContent = t("footer_nav_lab", next);
  const navMethods = document.getElementById("nav-link-methods");
  if (navMethods) navMethods.textContent = t("footer_nav_methods", next);
  const navCollection = document.getElementById("nav-collection-text");
  if (navCollection) navCollection.textContent = t("footer_nav_collection", next);
  if (dom.langLabel) dom.langLabel.textContent = next.toUpperCase();
  if (dom.langToggle) {
    dom.langToggle.setAttribute("aria-label", `${next.toUpperCase()}: ${t("lang_toggle_label", next)}`);
    dom.langToggle.title = t("lang_toggle_label", next);
  }

  // Hero
  const heroEyebrow = document.getElementById("hero-eyebrow");
  if (heroEyebrow) heroEyebrow.textContent = t("app_eyebrow", next);
  const heroTitle = document.getElementById("hero-title");
  if (heroTitle) heroTitle.innerHTML = t("app_title_html", next);
  const heroLede = document.getElementById("hero-lede");
  if (heroLede) heroLede.textContent = t("app_lede", next);
  const algoLabel = document.getElementById("algorithm-label");
  if (algoLabel) algoLabel.textContent = t("algo_picker_label", next);
  const algoReadsLabel = document.getElementById("algorithm-reads-label");
  if (algoReadsLabel) algoReadsLabel.textContent = t("signals_read", next);

  if (dom.searchInput) {
    dom.searchInput.placeholder = t("search_placeholder", next);
    dom.searchInput.setAttribute("aria-label", next === "id" ? "Cari lagu atau artis" : "Search songs or artists");
  }
  const searchClear = document.querySelector("[data-action='clear-search']");
  if (searchClear) searchClear.setAttribute("aria-label", t("search_clear", next));
  const searchHint = document.getElementById("search-hint");
  if (searchHint) {
    searchHint.innerHTML = next === "id"
      ? 'Tekan <kbd>/</kbd> untuk fokus. <kbd>Enter</kbd> membuka hasil pertama. Data multi-source.'
      : 'Press <kbd>/</kbd> to focus. <kbd>Enter</kbd> opens first result. Multi-source data.';
  }
  const quickLabel = document.getElementById("quick-seeds-label");
  if (quickLabel) quickLabel.textContent = t("quick_seeds_label", next);

  // Empty Lab
  const emptyEyebrow = document.getElementById("empty-lab-eyebrow");
  if (emptyEyebrow) emptyEyebrow.textContent = next === "id" ? "Lab" : "Laboratory";
  const emptyTitle = document.getElementById("empty-lab-title");
  if (emptyTitle) emptyTitle.textContent = t("empty_lab_title", next);
  const emptyDesc = document.getElementById("empty-lab-desc");
  if (emptyDesc) emptyDesc.textContent = t("empty_lab_desc", next);
  const emptyBtn = document.getElementById("empty-lab-btn");
  if (emptyBtn) emptyBtn.textContent = next === "id" ? "Cari lagu pertamamu" : "Search your first track";

  // Workspace
  const wsEyebrow = document.getElementById("workspace-eyebrow");
  if (wsEyebrow) wsEyebrow.textContent = next === "id" ? "Lab" : "Laboratory";
  const btnChange = document.getElementById("btn-change-track");
  if (btnChange) btnChange.textContent = next === "id" ? "Ganti lagu" : "Change track";
  const btnCopy = document.getElementById("btn-copy-link");
  if (btnCopy) btnCopy.textContent = next === "id" ? "Salin tautan" : "Copy link";
  const tabReco = document.getElementById("tab-reco-text");
  if (tabReco) tabReco.textContent = t("tab_reco", next);
  const tabCompare = document.getElementById("tab-compare-text");
  if (tabCompare) tabCompare.textContent = t("tab_compare", next);
  const tabBlend = document.getElementById("tab-blend-text");
  if (tabBlend) tabBlend.textContent = t("tab_blend", next);

  if (state.seed && dom.workspaceTitle) {
    dom.workspaceTitle.textContent = next === "id" ? `Sekitar ${state.seed.title}` : `Around ${state.seed.title}`;
  }

  // Methods Section
  if (dom.methodsEyebrow) dom.methodsEyebrow.textContent = t("methods_eyebrow", next);
  if (dom.methodsTitle) dom.methodsTitle.textContent = t("methods_title", next);
  if (dom.methodsDesc) dom.methodsDesc.textContent = t("methods_desc", next);
  if (dom.methodsScoreNote) dom.methodsScoreNote.textContent = t("methods_score_note", next);
  renderMethodsList(next);

  // Notes
  const notesEyebrow = document.getElementById("notes-eyebrow");
  if (notesEyebrow) notesEyebrow.textContent = t("notes_eyebrow", next);
  const notesHeading = document.getElementById("notes-heading");
  if (notesHeading) notesHeading.textContent = t("notes_heading", next);
  const n1 = document.getElementById("notes-item-1");
  if (n1) n1.textContent = t("notes_item_1", next);
  const n2 = document.getElementById("notes-item-2");
  if (n2) n2.textContent = t("notes_item_2", next);
  const n3 = document.getElementById("notes-item-3");
  if (n3) n3.textContent = t("notes_item_3", next);
  const n4 = document.getElementById("notes-item-4");
  if (n4) n4.textContent = t("notes_item_4", next);
  const n5 = document.getElementById("notes-item-5");
  if (n5) n5.textContent = t("notes_item_5", next);

  // Footer
  const footerWordmark = document.getElementById("footer-wordmark");
  if (footerWordmark) footerWordmark.textContent = "KQ Music Match";
  const footerTagline = document.getElementById("footer-tagline");
  if (footerTagline) footerTagline.textContent = t("footer_tagline", next);
  const footerLab = document.getElementById("footer-link-lab");
  if (footerLab) footerLab.textContent = t("footer_nav_lab", next);
  const footerMethods = document.getElementById("footer-link-methods");
  if (footerMethods) footerMethods.textContent = t("footer_nav_methods", next);
  const footerCollection = document.getElementById("footer-btn-collection");
  if (footerCollection) footerCollection.textContent = t("footer_nav_collection", next);
  const footerTop = document.getElementById("footer-link-top");
  if (footerTop) footerTop.textContent = t("footer_nav_top", next);
  const footerFine = document.getElementById("footer-fine");
  if (footerFine) footerFine.textContent = t("footer_fine", next);

  // Collection modal
  if (dom.collectionEyebrow) dom.collectionEyebrow.textContent = t("footer_nav_collection", next);
  if (dom.collectionTitle) dom.collectionTitle.textContent = t("collection_title", next);
  if (dom.collectionCloseBtn) dom.collectionCloseBtn.setAttribute("aria-label", t("close_dialog", next));

  // Player labels
  if (dom.player) dom.player.setAttribute("aria-label", t("player_label", next));
  if (dom.playerPrev) dom.playerPrev.setAttribute("aria-label", t("player_prev", next));
  if (dom.playerNext) dom.playerNext.setAttribute("aria-label", t("player_next", next));
  if (dom.playerClose) dom.playerClose.setAttribute("aria-label", t("player_close", next));
  if (dom.playerProgress) dom.playerProgress.setAttribute("aria-label", t("player_progress", next));
  if (dom.playerVolumeSlider) dom.playerVolumeSlider.setAttribute("aria-label", t("player_volume", next));
  player.sync();

  // Auth labels
  const authEyebrow = document.getElementById("auth-eyebrow");
  if (authEyebrow) authEyebrow.textContent = t("auth_eyebrow", next);
  const authCloseBtn = document.getElementById("auth-close-btn");
  if (authCloseBtn) authCloseBtn.setAttribute("aria-label", t("close_dialog", next));
  const tabLoginText = document.getElementById("auth-tab-login-text");
  if (tabLoginText) tabLoginText.textContent = t("login_tab", next);
  const tabRegText = document.getElementById("auth-tab-register-text");
  if (tabRegText) tabRegText.textContent = t("register_tab", next);

  const loginIdentLabel = document.getElementById("login-ident-label");
  if (loginIdentLabel) loginIdentLabel.textContent = t("label_ident", next);
  const loginPassLabel = document.getElementById("login-pass-label");
  if (loginPassLabel) loginPassLabel.textContent = t("label_pass", next);
  const loginSubmitText = document.getElementById("login-submit-text");
  if (loginSubmitText) loginSubmitText.textContent = t("login_tab", next);
  const loginNoAccount = document.getElementById("login-no-account");
  if (loginNoAccount) loginNoAccount.textContent = t("subtext_no_account", next);
  const loginSwitchBtn = document.getElementById("login-switch-btn");
  if (loginSwitchBtn) loginSwitchBtn.textContent = t("subtext_create_now", next);

  const regUserLabel = document.getElementById("reg-user-label");
  if (regUserLabel) regUserLabel.textContent = t("label_user", next);
  const regUserHint = document.getElementById("reg-user-hint");
  if (regUserHint) regUserHint.textContent = t("hint_user", next);
  const regEmailLabel = document.getElementById("reg-email-label");
  if (regEmailLabel) regEmailLabel.textContent = t("label_email", next);
  const regDisplayLabel = document.getElementById("reg-display-label");
  if (regDisplayLabel) regDisplayLabel.textContent = t("label_display", next);
  const regPassLabel = document.getElementById("reg-pass-label");
  if (regPassLabel) regPassLabel.textContent = t("label_pass", next);
  const regPassHint = document.getElementById("reg-pass-hint");
  if (regPassHint) regPassHint.textContent = next === "id" ? "Gunakan minimal 8 karakter." : "Use at least 8 characters.";
  const regSubmitText = document.getElementById("reg-submit-text");
  if (regSubmitText) regSubmitText.textContent = t("register_tab", next);
  const regHasAccount = document.getElementById("reg-has-account");
  if (regHasAccount) regHasAccount.textContent = t("subtext_has_account", next);
  const regSwitchBtn = document.getElementById("reg-switch-btn");
  if (regSwitchBtn) regSwitchBtn.textContent = t("subtext_login_here", next);

  if (dom.loginIdentInput) {
    dom.loginIdentInput.placeholder = next === "id" ? "cth. musicexplorer" : "e.g. musicexplorer";
  }
  if (dom.regUsernameInput) {
    dom.regUsernameInput.placeholder = next === "id" ? "cth. sonicexplorer" : "e.g. sonicexplorer";
  }
  if (dom.regEmailInput) {
    dom.regEmailInput.placeholder = next === "id" ? "kamu@domain.com" : "you@domain.com";
  }
  if (dom.regDisplayInput) {
    dom.regDisplayInput.placeholder = next === "id" ? "cth. Alice" : "e.g. Alice";
  }
  if (dom.regPasswordInput) {
    dom.regPasswordInput.placeholder = next === "id" ? "Minimal 8 karakter" : "At least 8 characters";
  }
  const searchLabel = document.getElementById("search-label");
  if (searchLabel) searchLabel.textContent = next === "id" ? "Cari lagu atau artis" : "Search songs or artists";
  const playerProgressLabel = document.getElementById("player-progress-label");
  if (playerProgressLabel) playerProgressLabel.textContent = next === "id" ? "Posisi preview" : "Preview position";

  const userSyncBtnLabel = document.getElementById("user-sync-btn-label");
  if (userSyncBtnLabel) userSyncBtnLabel.textContent = t("nav_sync_library", next);
  const userLogoutLabel = document.getElementById("user-logout-label");
  if (userLogoutLabel) userLogoutLabel.textContent = t("nav_sign_out", next);
  const userSyncText = document.getElementById("user-sync-text");
  if (userSyncText) userSyncText.textContent = t("cloud_synced", next);

  updateUserUI(state.user);

  // Dynamic Views & Cards
  renderMethodPicker();
  updateMethodPicker();
  updateWaveControls();

  if (state.chart.length) {
    const seed = state.chart[state.chartIndex];
    if (seed) dom.heroCard.innerHTML = renderHeroCard(seed, next);
    const quick = state.chart.filter((_, idx) => idx !== state.chartIndex).slice(0, 5);
    dom.quickList.innerHTML = renderQuickSeeds(quick, next);
  }

  if (state.seed) renderSeedPanelOnly();
  if (state.lab) renderCurrentView();
  renderCollectionIfOpen();
  if (state.search.status !== "idle") paintSearch();
}

function toggleLang() {
  const next = state.lang === "en" ? "id" : "en";
  applyLang(next);
  showToast(next === "en" ? "Language set to English." : "Bahasa diubah ke Bahasa Indonesia.");
}

function updateLikeCounts() {
  for (const node of dom.likeCounts) node.textContent = String(state.likes.length);
}

function updateUserUI(user = state.user) {
  state.user = user;
  if (user) {
    const name = user.displayName || user.username || "Account";
    const initial = name.charAt(0).toUpperCase();
    if (dom.navAuthLabel) dom.navAuthLabel.textContent = name;
    if (dom.userAvatarBadge) {
      dom.userAvatarBadge.hidden = false;
      dom.userAvatarBadge.textContent = initial;
    }
    if (dom.navAuthIcon) dom.navAuthIcon.hidden = true;
    if (dom.userAvatar) dom.userAvatar.textContent = initial;
    if (dom.userDisplayName) dom.userDisplayName.textContent = name;
    if (dom.userEmail) dom.userEmail.textContent = user.email || "";
    if (dom.navAuthBtn) {
      dom.navAuthBtn.dataset.action = "toggle-user-menu";
      // Nama aksesibel diambil dari isi tombol (inisial avatar + nama tampil)
      // supaya teks terlihat selalu tercakup. Judul membawa konteks akun.
      dom.navAuthBtn.removeAttribute("aria-label");
      dom.navAuthBtn.title = `${name}: ${t("nav_account", state.lang)}`;
    }
  } else {
    if (dom.navAuthLabel) dom.navAuthLabel.textContent = t("nav_sign_in", state.lang);
    if (dom.userAvatarBadge) dom.userAvatarBadge.hidden = true;
    if (dom.navAuthIcon) dom.navAuthIcon.hidden = false;
    if (dom.userMenuDropdown) dom.userMenuDropdown.hidden = true;
    if (dom.navAuthBtn) {
      dom.navAuthBtn.dataset.action = "open-auth";
      dom.navAuthBtn.setAttribute("aria-label", t("nav_sign_in", state.lang));
    }
  }
}

function openAuthModal(tab = "login") {
  if (dom.userMenuDropdown) dom.userMenuDropdown.hidden = true;
  switchAuthTab(tab);
  if (dom.authDialog && !dom.authDialog.open) {
    dom.authDialog.showModal();
    const firstInput = tab === "login" ? dom.loginForm?.querySelector("input") : dom.registerForm?.querySelector("input");
    firstInput?.focus();
  }
}

function closeAuthModal() {
  if (dom.authDialog?.open) {
    dom.authDialog.close();
  }
  clearAuthErrors();
}

function setFieldError(inputEl, errorEl, message) {
  if (inputEl) {
    inputEl.classList.add("is-invalid");
    inputEl.classList.remove("is-valid");
  }
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }
}

function clearFieldError(inputEl, errorEl, markValid = false) {
  if (inputEl) {
    inputEl.classList.remove("is-invalid");
    if (markValid && inputEl.value.trim().length > 0) {
      inputEl.classList.add("is-valid");
    } else {
      inputEl.classList.remove("is-valid");
    }
  }
  if (errorEl) {
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
}

function validateUsername(val) {
  const s = String(val ?? "").trim().replace(/\s+/g, " ");
  if (!s) {
    return t("err_user_required", state.lang);
  }
  if (s.length < 2) {
    return t("err_user_length", state.lang);
  }
  if (s.length > 30) {
    return t("err_user_length", state.lang);
  }
  if (!/^[a-zA-Z0-9_.\- ]+$/.test(s)) {
    return t("err_user_format", state.lang);
  }
  return null;
}

function validateEmail(val) {
  const s = String(val ?? "").trim();
  if (!s) {
    return t("err_email_required", state.lang);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
    return t("err_email_format", state.lang);
  }
  return null;
}

function validatePassword(val) {
  const s = String(val ?? "");
  if (!s) {
    return t("err_pass_required", state.lang);
  }
  if (s.length < MIN_PASSWORD_LENGTH) {
    return t("err_pass_length", state.lang);
  }
  return null;
}

function clearAuthErrors() {
  if (dom.loginError) {
    dom.loginError.hidden = true;
    dom.loginError.textContent = "";
  }
  if (dom.registerError) {
    dom.registerError.hidden = true;
    dom.registerError.textContent = "";
  }
  clearFieldError(dom.loginIdentInput, dom.loginIdentError);
  clearFieldError(dom.loginPasswordInput, dom.loginPassError);
  clearFieldError(dom.regUsernameInput, dom.regUserError);
  clearFieldError(dom.regEmailInput, dom.regEmailError);
  clearFieldError(dom.regDisplayInput, dom.regDisplayError);
  clearFieldError(dom.regPasswordInput, dom.regPassError);
}

function switchAuthTab(tab) {
  clearAuthErrors();
  const isLogin = tab === "login";
  if (dom.authTabLogin) {
    dom.authTabLogin.classList.toggle("is-active", isLogin);
    dom.authTabLogin.setAttribute("aria-selected", String(isLogin));
    dom.authTabLogin.tabIndex = isLogin ? 0 : -1;
  }
  if (dom.authTabRegister) {
    dom.authTabRegister.classList.toggle("is-active", !isLogin);
    dom.authTabRegister.setAttribute("aria-selected", String(!isLogin));
    dom.authTabRegister.tabIndex = isLogin ? -1 : 0;
  }
  if (dom.loginForm) dom.loginForm.hidden = !isLogin;
  if (dom.registerForm) dom.registerForm.hidden = isLogin;
  if (dom.authDialogTitle) {
    dom.authDialogTitle.textContent = isLogin ? t("auth_title_login", state.lang) : t("auth_title_register", state.lang);
  }
}

function togglePasswordVisibility(targetId, btn) {
  const input = document.getElementById(targetId);
  if (!input) return;
  const isPass = input.type === "password";
  input.type = isPass ? "text" : "password";
  btn.classList.toggle("is-visible", isPass);
  btn.setAttribute("aria-pressed", String(isPass));
  btn.setAttribute(
    "aria-label",
    isPass
      ? (state.lang === "id" ? "Sembunyikan kata sandi" : "Hide password")
      : (state.lang === "id" ? "Tampilkan kata sandi" : "Show password"),
  );
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  clearAuthErrors();
  const formData = new FormData(dom.loginForm);
  const identifier = String(formData.get("identifier") || "").trim();
  const password = String(formData.get("password") || "");

  let hasError = false;
  let firstInvalid = null;
  if (!identifier) {
    setFieldError(dom.loginIdentInput, dom.loginIdentError, t("err_ident_required", state.lang));
    hasError = true;
    if (!firstInvalid) firstInvalid = dom.loginIdentInput;
  }
  if (!password) {
    setFieldError(dom.loginPasswordInput, dom.loginPassError, t("err_pass_required", state.lang));
    hasError = true;
    if (!firstInvalid) firstInvalid = dom.loginPasswordInput;
  }
  if (hasError) {
    firstInvalid?.focus();
    return;
  }

  const submitBtn = document.getElementById("login-submit-btn");
  const spinner = submitBtn?.querySelector(".spinner");

  if (submitBtn) submitBtn.disabled = true;
  if (spinner) spinner.hidden = false;

  try {
    const result = await authLogin({ identifier, password });
    updateUserUI(result.user);

    // Merge cloud data with local library
    if (result.user?.data?.likes?.length) {
      const mergedMap = new Map((state.likes || []).map((t) => [String(t.id), t]));
      for (const item of result.user.data.likes) {
        if (item && item.id) mergedMap.set(String(item.id), item);
      }
      state.likes = Array.from(mergedMap.values()).slice(0, 40);
      saveLikes(state.likes);
      updateLikeCounts();
    }
    if (result.user?.data?.dislikes?.length) {
      const mergedMap = new Map((state.dislikes || []).map((t) => [String(t.id), t]));
      for (const item of result.user.data.dislikes) {
        if (item && item.id) mergedMap.set(String(item.id), item);
      }
      state.dislikes = Array.from(mergedMap.values()).slice(0, 40);
      saveDislikes(state.dislikes);
    }
    if (result.user?.data?.hiddenArtists?.length) {
      const mergedMap = new Map((state.hiddenArtists || []).map((t) => [String(t.artistId), t]));
      for (const item of result.user.data.hiddenArtists) {
        const artistId = Number(item?.artistId ?? item);
        if (artistId) mergedMap.set(String(artistId), { artistId, artist: String(item?.artist || "") });
      }
      state.hiddenArtists = Array.from(mergedMap.values()).slice(0, 50);
      saveHiddenArtists(state.hiddenArtists);
    }
    if (!result.user?.data?.likes?.length && (state.likes.length || state.dislikes.length || state.hiddenArtists.length)) {
      // Ada data lokal baru, dorong ke akun.
      syncUserData({
        likes: state.likes,
        dislikes: state.dislikes,
        hiddenArtists: state.hiddenArtists,
        history: state.history,
        weights: state.weights,
      });
    }
    if (state.lab) scheduleTasteRefresh();

    closeAuthModal();
    showToast(t("login_success", state.lang, { name: result.user.displayName || result.user.username }));
  } catch (err) {
    if (err.field === "identifier") {
      setFieldError(dom.loginIdentInput, dom.loginIdentError, err.message);
      dom.loginIdentInput?.focus();
    } else if (err.field === "password") {
      setFieldError(dom.loginPasswordInput, dom.loginPassError, err.message);
      dom.loginPasswordInput?.focus();
    } else {
      if (dom.loginError) {
        dom.loginError.textContent = err.message || t("err_login_invalid", state.lang);
        dom.loginError.hidden = false;
      }
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
    if (spinner) spinner.hidden = true;
  }
}

async function handleRegisterSubmit(event) {
  event.preventDefault();
  clearAuthErrors();
  const formData = new FormData(dom.registerForm);
  const username = String(formData.get("username") || "");
  const email = String(formData.get("email") || "");
  const displayName = String(formData.get("displayName") || "");
  const password = String(formData.get("password") || "");

  // Pre-validate fields with clear descriptive errors
  const userErr = validateUsername(username);
  const emailErr = validateEmail(email);
  const passErr = validatePassword(password);

  let hasError = false;
  let firstInvalid = null;

  if (userErr) {
    setFieldError(dom.regUsernameInput, dom.regUserError, userErr);
    hasError = true;
    if (!firstInvalid) firstInvalid = dom.regUsernameInput;
  }
  if (emailErr) {
    setFieldError(dom.regEmailInput, dom.regEmailError, emailErr);
    hasError = true;
    if (!firstInvalid) firstInvalid = dom.regEmailInput;
  }
  if (passErr) {
    setFieldError(dom.regPasswordInput, dom.regPassError, passErr);
    hasError = true;
    if (!firstInvalid) firstInvalid = dom.regPasswordInput;
  }

  if (hasError) {
    firstInvalid?.focus();
    return;
  }

  const submitBtn = document.getElementById("reg-submit-btn");
  const spinner = submitBtn?.querySelector(".spinner");

  if (submitBtn) submitBtn.disabled = true;
  if (spinner) spinner.hidden = false;

  try {
    const result = await authRegister({ username, email, displayName, password });
    updateUserUI(result.user);

    // Initial sync of current local library into the new account
    if (state.likes.length || state.history.length || state.dislikes.length || state.hiddenArtists.length) {
      await syncUserData({
        likes: state.likes,
        dislikes: state.dislikes,
        hiddenArtists: state.hiddenArtists,
        history: state.history,
        weights: state.weights,
      });
    }

    closeAuthModal();
    showToast(t("register_success", state.lang, { name: result.user.displayName || result.user.username }));
  } catch (err) {
    if (err.field === "username") {
      setFieldError(dom.regUsernameInput, dom.regUserError, err.message);
      dom.regUsernameInput?.focus();
    } else if (err.field === "email") {
      setFieldError(dom.regEmailInput, dom.regEmailError, err.message);
      dom.regEmailInput?.focus();
    } else if (err.field === "password") {
      setFieldError(dom.regPasswordInput, dom.regPassError, err.message);
      dom.regPasswordInput?.focus();
    } else {
      if (dom.registerError) {
        dom.registerError.textContent = err.message || t("err_general", state.lang);
        dom.registerError.hidden = false;
      }
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
    if (spinner) spinner.hidden = true;
  }
}

async function handleLogout() {
  if (dom.userMenuDropdown) dom.userMenuDropdown.hidden = true;
  await authLogout();
  updateUserUI(null);
  showToast(t("logout_success", state.lang));
}

async function handleSyncNow() {
  if (!state.user) return;
  if (dom.userMenuDropdown) dom.userMenuDropdown.hidden = true;
  showToast(state.lang === "id" ? "Menyinkronkan koleksi..." : "Syncing library...");
  try {
    await syncUserData({
      likes: state.likes,
      dislikes: state.dislikes,
      hiddenArtists: state.hiddenArtists,
      history: state.history,
      weights: state.weights,
      theme: state.theme,
      lang: state.lang,
    });
    showToast(t("sync_success", state.lang));
  } catch {
    showToast(state.lang === "id" ? "Gagal menyinkronkan." : "Sync failed.");
  }
}

function scrollWorkspace() {
  dom.workspace.scrollIntoView({
    behavior: REDUCED_MOTION ? "auto" : "smooth",
    block: "start",
  });
}

function focusSearch() {
  const run = () => {
    dom.searchInput.focus({ preventScroll: true });
    dom.searchInput.select();
    dom.searchInput.scrollIntoView({
      behavior: REDUCED_MOTION ? "auto" : "smooth",
      block: "center",
    });
  };
  if (dom.collectionDialog.open) {
    dom.collectionDialog.close();
    requestAnimationFrame(run);
    return;
  }
  run();
}

function updateUrl() {
  if (!state.seedId) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
    return;
  }
  const params = new URLSearchParams();
  params.set("track", String(state.seedId));
  params.set("method", state.method);
  params.set("view", state.view);
  if (state.wave > 0) params.set("wave", String(state.wave));
  if (state.focusId) params.set("focus", String(state.focusId));
  window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}${window.location.hash}`);
}

function updateViewTabs() {
  const tabs = [...dom.viewTabs.querySelectorAll("[data-view]")];
  for (const tab of tabs) {
    const selected = tab.dataset.view === state.view;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  dom.labContent.setAttribute("aria-labelledby", `tab-${state.view}`);
}

function updateWaveControls() {
  const hasLab = Boolean(state.lab);
  const canRefresh =
    hasLab && state.waveCount > 1 && !state.refresh.loading && !state.load.loading;
  const lang = state.lang || "en";
  if (dom.waveButton) {
    dom.waveButton.disabled = !canRefresh;
    dom.waveButton.setAttribute("aria-busy", String(state.refresh.loading));
    dom.waveButton.title = !hasLab
      ? (lang === "id" ? "Muat lagu dulu untuk membuka gelombang kandidat." : "Load a track first to unlock candidate waves.")
      : state.waveCount <= 1
        ? (lang === "id" ? "Deezer belum memberi cukup kandidat untuk gelombang baru." : "Deezer returned too few candidates for new waves.")
        : state.wave + 1 >= state.waveCount
          ? (lang === "id" ? "Semua gelombang sudah dibuka. Klik untuk kembali ke gelombang pertama." : "All waves viewed. Click to loop back to the first wave.")
          : (lang === "id" ? `Ambil gelombang ${state.wave + 2} dari ${state.waveCount}.` : `Fetch wave ${state.wave + 2} of ${state.waveCount}.`);
  }
  if (dom.waveLabel) {
    dom.waveLabel.textContent = state.refresh.loading
      ? (lang === "id" ? "Menyusun gelombang..." : "Building wave...")
      : hasLab && state.waveCount > 1 && state.wave + 1 >= state.waveCount
        ? t("wave_restart", lang)
        : t("wave_button", lang);
  }
  if (dom.waveStatus) {
    dom.waveStatus.textContent = hasLab
      ? t("wave_status", lang, { wave: state.wave + 1, total: Math.max(1, state.waveCount) })
      : (lang === "id" ? "Gelombang belum tersedia" : "Wave not yet available");
  }
}

function ensureCompare(lab) {
  const available = lab.methods.filter((method) => method.available).map((method) => method.id);
  state.compare = state.compare.filter((id) => available.includes(id));
  if (!state.compare.length) {
    state.compare = available.slice(0, 3);
    return;
  }
  if (state.compare.length < 2) {
    for (const id of available) {
      if (!state.compare.includes(id)) state.compare.push(id);
      if (state.compare.length >= 2) break;
    }
  }
}

function renderSeedPanelOnly() {
  if (state.seed) {
    dom.seedPanel.innerHTML = renderSeedPanel({ seed: state.seed, likes: state.likes, lang: state.lang });
  }
}

function renderCurrentView() {
  if (!state.lab) return;
  dom.labContent.removeAttribute("aria-busy");
  if (state.view === "compare") {
    dom.labContent.innerHTML = renderCompare(state);
  } else if (state.view === "blend") {
    state.lastBlend = computeBlend(state.lab, state.weights);
    dom.labContent.innerHTML = renderBlend(state, state.lastBlend);
  } else {
    dom.labContent.innerHTML = renderReco(state);
  }
  player.sync();
  updateWaveControls();
  schedulePrefetch();
}

function renderCollectionIfOpen({ focusRemove } = {}) {
  if (!dom.collectionDialog.open) return;
  dom.collectionBody.innerHTML = renderCollection({
    likes: state.likes,
    dislikes: state.dislikes,
    hiddenArtists: state.hiddenArtists,
    history: state.history,
    lab: state.lab,
    lang: state.lang,
  });
  if (focusRemove) {
    const action = focusRemove.action;
    const trackId = String(focusRemove.trackId);
    const buttons = [...dom.collectionBody.querySelectorAll(`[data-action="${action}"]`)];
    const next = buttons.find((button) => button.dataset.trackId !== trackId) || buttons[0];
    (next || dom.collectionDialog.querySelector("[data-action='close-collection']"))?.focus({ preventScroll: true });
  }
}

function openCollection() {
  dom.collectionBody.innerHTML = renderCollection({
    likes: state.likes,
    dislikes: state.dislikes,
    hiddenArtists: state.hiddenArtists,
    history: state.history,
    lab: state.lab,
    lang: state.lang,
  });
  if (!dom.collectionDialog.open) dom.collectionDialog.showModal();
}

function findTrack(id) {
  const key = String(id);
  if (state.seed && String(state.seed.id) === key) return state.seed;
  const candidate = state.lab?.candidates.find((track) => String(track.id) === key);
  if (candidate) return candidate;
  return (
    state.likes.find((track) => String(track.id) === key) ||
    (state.dislikes || []).find((track) => String(track.id) === key) ||
    null
  );
}

function addHistory(seed) {
  if (!seed?.id) return;
  state.history = [
    {
      id: seed.id,
      title: seed.title,
      artist: seed.artist,
      cover: seed.cover,
      at: Date.now(),
    },
    ...state.history.filter((item) => String(item.id) !== String(seed.id)),
  ].slice(0, 12);
  saveHistory(state.history);
  renderCollectionIfOpen();
}

function labOptions() {
  return {
    dislikes: state.dislikes,
    hiddenArtistIds: state.hiddenArtists.map((item) => item.artistId),
    focusId: state.focusId,
  };
}

function labKey(wave) {
  return JSON.stringify({
    seedId: state.seedId,
    wave,
    likes: state.likes.map((item) => item.id),
    dislikes: state.dislikes.map((item) => item.id),
    hiddenArtists: state.hiddenArtists.map((item) => item.artistId),
    focusId: state.focusId,
  });
}

function resetPrefetch() {
  window.clearTimeout(state.prefetch.timer);
  state.prefetch = { key: null, promise: null, timer: 0 };
}

// Ambil gelombang berikutnya di latar belakang supaya tombol gelombang
// terasa instan. Hanya berjalan saat tab terlihat dan hasil sudah tampil.
function schedulePrefetch() {
  if (!state.lab || !state.seedId || state.waveCount <= 1 || state.load.loading) return;
  if (document.visibilityState === "hidden") return;
  const nextWave = state.wave + 1 >= state.waveCount ? 0 : state.wave + 1;
  const key = labKey(nextWave);
  if (state.prefetch.key === key) return;
  resetPrefetch();
  state.prefetch.key = key;
  state.prefetch.timer = window.setTimeout(() => {
    if (state.prefetch.key !== key) return;
    state.prefetch.promise = getLab(state.seedId, state.likes, undefined, nextWave, labOptions())
      .catch(() => {
        if (state.prefetch.key === key) resetPrefetch();
        return null;
      });
  }, 700);
}

function scheduleTasteRefresh() {
  if (!state.lab || !state.seedId) return;
  window.clearTimeout(state.taste.timer);
  state.taste.timer = window.setTimeout(refreshTaste, 350);
}

async function refreshTaste() {
  if (!state.lab || !state.seedId) return;
  const requestedWave = state.wave;
  const seq = ++state.taste.seq;
  state.taste.controller?.abort();
  const controller = new AbortController();
  state.taste.controller = controller;
  try {
    const lab = await getLab(state.seedId, state.likes, controller.signal, requestedWave, labOptions());
    if (seq !== state.taste.seq) return;
    if (state.wave !== requestedWave) {
      scheduleTasteRefresh();
      return;
    }
    state.lab = lab;
    state.seed = lab.seed;
    state.wave = Number.isFinite(Number(lab.meta?.wave)) ? Number(lab.meta.wave) : state.wave;
    state.waveCount = Math.max(1, Number(lab.meta?.waveCount) || state.waveCount);
    resetPrefetch();
    ensureCompare(lab);
    renderCurrentView();
    updateUrl();
  } catch (error) {
    if (error.name === "AbortError") return;
    if (seq === state.taste.seq) {
      showToast(state.lang === "id" ? "Selera belum bisa dihitung ulang. Coba simpan lagu sekali lagi." : "Unable to recalculate taste. Try liking a track again.");
    }
  }
}

function toggleLike(track) {
  if (!track?.id) {
    showToast(state.lang === "id" ? "Lagu ini tidak ditemukan. Coba muat ulang lab." : "Track not found. Try reloading the lab.");
    return;
  }
  const wasUnlocked = state.likes.length >= 2;
  const index = state.likes.findIndex((like) => String(like.id) === String(track.id));
  if (index >= 0) {
    state.likes.splice(index, 1);
  } else {
    state.likes.unshift(likeFromTrack(track));
  }
  saveLikes(state.likes);
  updateLikeCounts();
  if (state.seed && String(state.seed.id) === String(track.id)) renderSeedPanelOnly();
  if (state.lab) renderCurrentView();
  renderCollectionIfOpen();
  const isUnlocked = state.likes.length >= 2;
  if (!wasUnlocked && isUnlocked) {
    showToast(state.lang === "id" ? "Selera Kamu terbuka. Hasilnya sedang dihitung ulang." : "Your Taste is unlocked. Recalculating recommendations.");
  }
  if (wasUnlocked && !isUnlocked) {
    showToast(state.lang === "id" ? "Selera Kamu terkunci lagi. Butuh minimal dua like." : "Your Taste is locked again. Requires at least two likes.");
  }
  scheduleTasteRefresh();
  requestAnimationFrame(() => {
    const buttons = [...document.querySelectorAll("[data-action='like-track']")];
    buttons.find((button) => button.dataset.trackId === String(track.id))?.focus({ preventScroll: true });
  });
}

function removeLike(id) {
  const wasUnlocked = state.likes.length >= 2;
  state.likes = state.likes.filter((like) => String(like.id) !== String(id));
  saveLikes(state.likes);
  updateLikeCounts();
  if (state.seed && String(state.seed.id) === String(id)) renderSeedPanelOnly();
  if (state.lab) renderCurrentView();
  renderCollectionIfOpen({ focusRemove: { action: "remove-like", trackId: id } });
  if (wasUnlocked && state.likes.length < 2) {
    showToast(state.lang === "id" ? "Selera Kamu terkunci lagi. Butuh minimal dua like." : "Your Taste is locked again. Requires at least two likes.");
  }
  scheduleTasteRefresh();
}

function toggleDislike(track) {
  if (!track?.id) {
    showToast(state.lang === "id" ? "Lagu ini tidak ditemukan. Coba muat ulang lab." : "Track not found. Try reloading the lab.");
    return;
  }
  const index = state.dislikes.findIndex((item) => String(item.id) === String(track.id));
  const wasDisliked = index >= 0;
  if (wasDisliked) {
    state.dislikes.splice(index, 1);
  } else {
    state.dislikes.unshift(likeFromTrack(track));
    // Like dan kurang cocok tidak bisa aktif bersamaan pada lagu yang sama.
    state.likes = state.likes.filter((like) => String(like.id) !== String(track.id));
    saveLikes(state.likes);
    updateLikeCounts();
  }
  saveDislikes(state.dislikes);
  if (String(state.focusId || "") === String(track.id)) state.focusId = null;
  if (state.lab) renderCurrentView();
  renderCollectionIfOpen();
  scheduleTasteRefresh();
  showToast(
    wasDisliked
      ? (state.lang === "id" ? "Tanda kurang cocok dihapus." : "Not-for-me mark removed.")
      : (state.lang === "id" ? "Ditandai kurang cocok. Hasil sedang dihitung ulang." : "Marked not for me. Recalculating."),
  );
  requestAnimationFrame(() => {
    const buttons = [...document.querySelectorAll("[data-action='dislike-track']")];
    buttons.find((button) => button.dataset.trackId === String(track.id))?.focus({ preventScroll: true });
  });
}

function hideArtist(artistId, artist) {
  const id = Number(artistId);
  if (!id) return;
  if (state.hiddenArtists.some((item) => item.artistId === id)) return;
  state.hiddenArtists.push({ artistId: id, artist: String(artist || "") });
  saveHiddenArtists(state.hiddenArtists);
  if (state.lab) renderCurrentView();
  renderCollectionIfOpen();
  scheduleTasteRefresh();
  showToast(
    state.lang === "id"
      ? `Lagu ${artist} disembunyikan. Hasil sedang dihitung ulang.`
      : `Songs by ${artist} hidden. Recalculating.`,
  );
}

function setFocus(trackId) {
  const id = Number(trackId);
  if (!id) return;
  state.focusId = String(state.focusId || "") === String(id) ? null : id;
  resetPrefetch();
  if (state.lab) renderCurrentView();
  updateUrl();
  if (state.focusId) scheduleTasteRefresh();
}

function removeDislike(id) {
  state.dislikes = state.dislikes.filter((item) => String(item.id) !== String(id));
  saveDislikes(state.dislikes);
  if (state.lab) renderCurrentView();
  renderCollectionIfOpen({ focusRemove: { action: "remove-dislike", trackId: id } });
  scheduleTasteRefresh();
}

function removeHiddenArtist(artistId) {
  state.hiddenArtists = state.hiddenArtists.filter(
    (item) => String(item.artistId) !== String(artistId),
  );
  saveHiddenArtists(state.hiddenArtists);
  if (state.lab) renderCurrentView();
  renderCollectionIfOpen({ focusRemove: { action: "remove-hidden-artist", trackId: artistId } });
  scheduleTasteRefresh();
}

function removeHistory(id) {
  state.history = state.history.filter((item) => String(item.id) !== String(id));
  saveHistory(state.history);
  renderCollectionIfOpen({ focusRemove: { action: "remove-history", trackId: id } });
}

function clearLikes() {
  if (!state.likes.length) return;
  if (!window.confirm(state.lang === "id" ? "Hapus semua lagu yang disimpan? Tindakan ini tidak bisa dibatalkan." : "Delete all saved songs? This cannot be undone.")) return;
  const wasUnlocked = state.likes.length >= 2;
  state.likes = [];
  saveLikes(state.likes);
  updateLikeCounts();
  renderSeedPanelOnly();
  if (state.lab) renderCurrentView();
  renderCollectionIfOpen();
  if (wasUnlocked) {
    showToast(state.lang === "id" ? "Semua like dihapus. Selera Kamu terkunci." : "All likes removed. Your Taste is locked.");
  }
  scheduleTasteRefresh();
}

function clearHistory() {
  if (!state.history.length) return;
  if (!window.confirm(state.lang === "id" ? "Hapus seluruh riwayat lagu yang dibuka?" : "Clear your entire listening history?")) return;
  state.history = [];
  saveHistory(state.history);
  renderCollectionIfOpen();
  showToast(state.lang === "id" ? "Riwayat dihapus." : "History cleared.");
}

function playFrom(queueName, trackId, methodId) {
  let tracks = [];
  if (queueName === "seed") {
    tracks = state.seed ? [state.seed] : [];
  } else if (queueName === "reco") {
    tracks = state.lab ? recoTracks(state) : [];
  } else if (queueName === "compare") {
    tracks = state.lab ? compareTracks(state, methodId) : [];
  } else if (queueName === "blend") {
    tracks = state.lastBlend?.tracks.map((entry) => entry.track) || [];
  } else if (queueName === "likes") {
    tracks = state.likes;
  }
  player.playQueue(tracks, trackId);
}

function seedTrack(id) {
  if (dom.collectionDialog.open) dom.collectionDialog.close();
  openTrack(id, { scroll: true });
}

function methodInfo(id) {
  const methods = state.methodInfo || getMethodInfo(state.lang);
  return methods.find((method) => method.id === id);
}

function renderMethodPicker() {
  if (!dom.algorithmChips) return;
  const methods = state.methodInfo || getMethodInfo(state.lang);
  dom.algorithmChips.innerHTML = methods.map(
    (method) => `
      <button
        type="button"
        class="algorithm-chip"
        data-action="pick-method"
        data-method="${method.id}"
        aria-pressed="false"
        style="--method-color: ${method.color}"
      >
        <span class="algorithm-dot" aria-hidden="true"></span>
        ${method.name}
      </button>
    `,
  ).join("");
}

function updateMethodPicker() {
  if (!dom.algorithmChips) return;
  for (const chip of dom.algorithmChips.querySelectorAll("[data-method]")) {
    chip.setAttribute("aria-pressed", String(chip.dataset.method === state.method));
  }
  const method = methodInfo(state.method);
  if (method && dom.algorithmReads) dom.algorithmReads.textContent = method.reads;
}

function setMethod(id, { scroll = false, focusTab = true } = {}) {
  if (!METHOD_IDS.includes(id)) return;
  if (state.focusId) {
    state.focusId = null;
    resetPrefetch();
  }
  state.method = id;
  saveMethod(id);
  updateMethodPicker();
  if (state.lab) renderCurrentView();
  updateUrl();
  if (focusTab) {
    requestAnimationFrame(() => {
      document.getElementById(`method-tab-${id}`)?.focus({ preventScroll: true });
    });
  }
  if (scroll) scrollWorkspace();
}

function setView(view, { focusTab = false } = {}) {
  if (!VIEWS.includes(view)) return;
  state.view = view;
  updateViewTabs();
  if (state.lab) renderCurrentView();
  updateUrl();
  if (focusTab) {
    document.getElementById(`tab-${view}`)?.focus({ preventScroll: true });
  }
}

async function refreshLab() {
  if (!state.lab || !state.seedId || state.refresh.loading || state.load.loading) return;
  const wrapped = state.wave + 1 >= state.waveCount;
  const nextWave = wrapped ? 0 : state.wave + 1;
  const token = ++state.refresh.token;
  state.refresh.controller?.abort();
  const controller = new AbortController();
  state.refresh.controller = controller;
  state.refresh.loading = true;
  updateWaveControls();
  dom.labContent.setAttribute("aria-busy", "true");
  try {
    const key = labKey(nextWave);
    let lab = null;
    if (state.prefetch.key === key && state.prefetch.promise) {
      lab = await state.prefetch.promise;
    }
    if (!lab) {
      lab = await getLab(state.seedId, state.likes, controller.signal, nextWave, labOptions());
    }
    if (token !== state.refresh.token) return;
    resetPrefetch();
    state.lab = lab;
    state.seed = lab.seed;
    state.wave = Number.isFinite(Number(lab.meta?.wave)) ? Number(lab.meta.wave) : nextWave;
    state.waveCount = Math.max(1, Number(lab.meta?.waveCount) || 1);
    ensureCompare(lab);
    renderCurrentView();
    updateUrl();
    showToast(
      wrapped
        ? (state.lang === "id" ? "Kembali ke gelombang pertama." : "Returned to the first wave.")
        : (state.lang === "id"
            ? `Gelombang ${state.wave + 1} dari ${state.waveCount}. ${lab.candidates.length} kandidat baru.`
            : `Wave ${state.wave + 1} of ${state.waveCount}. ${lab.candidates.length} new candidates.`),
    );
  } catch (error) {
    if (error.name === "AbortError") return;
    if (token === state.refresh.token) {
      showToast(state.lang === "id" ? "Gelombang baru belum bisa disusun. Coba lagi." : "Could not build new wave. Please try again.");
    }
  } finally {
    if (token === state.refresh.token) {
      state.refresh.loading = false;
      dom.labContent.removeAttribute("aria-busy");
      updateWaveControls();
    }
  }
}

function toggleCompare(id) {
  const method = state.lab?.methods.find((item) => item.id === id);
  if (!method || !method.available) return;
  const index = state.compare.indexOf(id);
  if (index >= 0) {
    if (state.compare.length <= 2) {
      showToast(state.lang === "id" ? "Bandingkan butuh minimal dua metode." : "Comparison requires at least two methods.");
      return;
    }
    state.compare.splice(index, 1);
  } else {
    if (state.compare.length >= 3) {
      showToast(state.lang === "id" ? "Maksimal tiga metode. Matikan salah satu dulu." : "Maximum three methods. Deselect one first.");
      return;
    }
    state.compare.push(id);
  }
  renderCurrentView();
  requestAnimationFrame(() => {
    const buttons = [...document.querySelectorAll("[data-action='toggle-compare']")];
    buttons.find((button) => button.dataset.method === id)?.focus({ preventScroll: true });
  });
}

function isPresetActive(preset) {
  return METHOD_IDS.every((id) => Number(state.weights[id]) === Number(preset.weights[id]));
}

function updatePresetButtons() {
  for (const button of document.querySelectorAll("[data-action='apply-preset']")) {
    const preset = state.presets.find((item) => item.id === button.dataset.preset);
    if (preset) button.setAttribute("aria-pressed", String(isPresetActive(preset)));
  }
}

function syncWeightInputs() {
  for (const input of document.querySelectorAll("[data-weight-id]")) {
    const id = input.dataset.weightId;
    if (!METHOD_IDS.includes(id)) continue;
    input.value = String(state.weights[id]);
    const label = input.closest(".weight-row")?.querySelector(".weight-row-top strong");
    if (label) label.textContent = `${state.weights[id]}%`;
  }
}

function updateBlendResults() {
  if (!state.lab || state.view !== "blend") return;
  state.lastBlend = computeBlend(state.lab, state.weights);
  const container = document.getElementById("blend-results");
  if (container) {
    container.innerHTML = renderBlendResults(state, state.lastBlend);
    player.sync();
  }
}

function onWeightInput(input) {
  const id = input.dataset.weightId;
  if (!METHOD_IDS.includes(id)) return;
  const value = clamp(Number(input.value) || 0, 0, 100);
  state.weights[id] = value;
  saveWeights(state.weights);
  const label = input.closest(".weight-row")?.querySelector(".weight-row-top strong");
  if (label) label.textContent = `${value}%`;
  updatePresetButtons();
  updateBlendResults();
}

function applyPreset(id) {
  const preset = state.presets.find((item) => item.id === id);
  if (!preset) return;
  state.weights = { ...preset.weights };
  saveWeights(state.weights);
  syncWeightInputs();
  updatePresetButtons();
  updateBlendResults();
}

function useTaste() {
  if (dom.collectionDialog.open) dom.collectionDialog.close();
  if (!state.lab) {
    showToast(state.lang === "id" ? "Pilih lagu dulu, lalu buka metode Selera Kamu." : "Select a track first, then open Your Taste.");
    focusSearch();
    return;
  }
  state.view = "reco";
  setView("reco");
  setMethod("taste", { scroll: true });
}

async function copyLink() {
  const url = window.location.href;
  try {
    if (!navigator.clipboard) throw new Error(state.lang === "id" ? "Clipboard tidak tersedia." : "Clipboard not available.");
    await navigator.clipboard.writeText(url);
    showToast(state.lang === "id" ? "Tautan disalin." : "Link copied to clipboard.");
  } catch {
    window.prompt(state.lang === "id" ? "Salin tautan ini:" : "Copy this link:", url);
  }
}

function paintSearch() {
  const { status, q, results, active, error } = state.search;
  dom.searchResults.innerHTML = renderSearchState({ status, query: q, results, active, error }, state.lang);
  if (status === "results") dom.searchResults.setAttribute("role", "listbox");
  else dom.searchResults.removeAttribute("role");
  const open = status !== "idle";
  dom.searchResults.hidden = !open;
  dom.searchInput.setAttribute("aria-expanded", String(open));
  if (active >= 0) dom.searchInput.setAttribute("aria-activedescendant", `search-option-${active}`);
  else dom.searchInput.removeAttribute("aria-activedescendant");
}

function closeSearch() {
  window.clearTimeout(state.search.timer);
  state.search.controller?.abort();
  state.search.seq += 1;
  state.search.status = "idle";
  state.search.results = [];
  state.search.active = -1;
  paintSearch();
}

async function executeSearch(query) {
  if (query.length < 2) return;
  const seq = ++state.search.seq;
  state.search.controller?.abort();
  const controller = new AbortController();
  state.search.controller = controller;
  state.search.status = "loading";
  state.search.error = "";
  state.search.active = -1;
  paintSearch();
  try {
    const results = await searchTracks(query, controller.signal);
    if (seq !== state.search.seq) return;
    state.search.results = results;
    state.search.status = results.length ? "results" : "empty";
    paintSearch();
  } catch (error) {
    if (error.name === "AbortError") return;
    if (seq !== state.search.seq) return;
    state.search.status = "error";
    state.search.error = error.message;
    paintSearch();
  }
}

function runSearch(raw, { immediate = false } = {}) {
  const query = String(raw || "").trim();
  state.search.q = query;
  window.clearTimeout(state.search.timer);
  if (query.length < 2) {
    closeSearch();
    return;
  }
  if (immediate) {
    executeSearch(query);
    return;
  }
  state.search.timer = window.setTimeout(() => executeSearch(query), 280);
}

function pickSearch(index) {
  const track = state.search.results[index];
  if (!track) return;
  dom.searchInput.value = track.title;
  dom.searchClear.hidden = false;
  closeSearch();
  dom.searchInput.blur();
  openTrack(track.id, { scroll: true });
}

function scrollActiveSearchOption() {
  if (state.search.active < 0) return;
  document.getElementById(`search-option-${state.search.active}`)?.scrollIntoView({ block: "nearest" });
}

function handleSearchKeydown(event) {
  const count = state.search.results.length;
  if (event.key === "ArrowDown") {
    if (!count) {
      if (state.search.status === "idle" && state.search.q.length >= 2) {
        executeSearch(state.search.q);
      }
      return;
    }
    event.preventDefault();
    state.search.active = (state.search.active + 1) % count;
    paintSearch();
    scrollActiveSearchOption();
    return;
  }
  if (event.key === "ArrowUp") {
    if (!count) return;
    event.preventDefault();
    state.search.active = state.search.active <= 0 ? count - 1 : state.search.active - 1;
    paintSearch();
    scrollActiveSearchOption();
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    if (state.search.active >= 0 && count) {
      pickSearch(state.search.active);
      return;
    }
    if (count) {
      pickSearch(0);
      return;
    }
    if (state.search.q.length >= 2) executeSearch(state.search.q);
    return;
  }
  if (event.key === "Escape") {
    if (state.search.status !== "idle") {
      event.preventDefault();
      closeSearch();
    } else {
      dom.searchInput.blur();
    }
  }
}

async function openTrack(rawId, { scroll = false, force = false, wave = 0, focusId = null } = {}) {
  const trackId = Number(rawId);
  if (!Number.isSafeInteger(trackId) || trackId <= 0) return;
  const requestedWave = Number.isFinite(Number(wave)) ? Math.max(0, Math.floor(Number(wave))) : 0;
  const requestedFocus = Number(focusId) || null;
  if (
    !force &&
    state.lab &&
    String(state.seedId) === String(trackId) &&
    requestedWave === state.wave &&
    requestedFocus === (Number(state.focusId) || null)
  ) {
    if (scroll) scrollWorkspace();
    return;
  }
  if (!force && state.load.loading && String(state.seedId) === String(trackId)) {
    if (scroll) scrollWorkspace();
    return;
  }

  const token = ++state.load.token;
  state.load.controller?.abort();
  state.refresh.controller?.abort();
  state.refresh.loading = false;
  state.taste.seq += 1;
  state.taste.controller?.abort();
  state.taste.controller = null;
  window.clearTimeout(state.taste.timer);
  resetPrefetch();
  const controller = new AbortController();
  state.load.controller = controller;
  state.seedId = trackId;
  state.focusId = requestedFocus;
  state.seed = null;
  state.lab = null;
  state.wave = requestedWave;
  state.waveCount = 1;
  state.lastBlend = null;
  state.load.loading = true;
  state.load.error = null;

  dom.emptyLab.hidden = true;
  dom.workspace.hidden = false;
  dom.workspaceTitle.textContent = state.lang === "id" ? "Membaca lagu..." : "Reading track...";
  dom.seedPanel.innerHTML = renderSeedLoading();
  dom.labContent.innerHTML = renderLoading(state.lang);
  dom.labContent.setAttribute("aria-busy", "true");
  updateViewTabs();
  updateWaveControls();
  updateUrl();
  if (scroll) scrollWorkspace();

  getSeed(trackId, controller.signal)
    .then((seed) => {
      if (token !== state.load.token) return;
      state.seed = seed;
      renderSeedPanelOnly();
      dom.workspaceTitle.textContent = state.lang === "id" ? `Sekitar ${seed.title}` : `Around ${seed.title}`;
    })
    .catch((error) => {
      if (error.name === "AbortError" || token !== state.load.token) return;
      if (state.lab) return;
      dom.seedPanel.innerHTML = renderSeedError(state.lang === "id" ? "Data lagu tidak bisa dibaca dari Deezer." : "Could not read track data from Deezer.");
    });

  try {
    const lab = await getLab(trackId, state.likes, controller.signal, state.wave, labOptions());
    if (token !== state.load.token) return;
    state.lab = lab;
    state.seed = lab.seed;
    state.seedId = lab.seed.id;
    state.wave = Number.isFinite(Number(lab.meta?.wave)) ? Number(lab.meta.wave) : state.wave;
    state.waveCount = Math.max(1, Number(lab.meta?.waveCount) || 1);
    state.load.loading = false;
    state.load.error = null;
    dom.seedPanel.innerHTML = renderSeedPanel({ seed: lab.seed, likes: state.likes, lang: state.lang });
    dom.workspaceTitle.textContent = state.lang === "id" ? `Sekitar ${lab.seed.title}` : `Around ${lab.seed.title}`;
    ensureCompare(lab);
    addHistory(lab.seed);
    if (!lab.methods.some((method) => method.id === state.method)) state.method = "sonic";
    renderCurrentView();
    updateViewTabs();
    updateUrl();
  } catch (error) {
    if (error.name === "AbortError" || token !== state.load.token) return;
    state.load.loading = false;
    state.load.error = error.message;
    dom.workspaceTitle.textContent = state.seed
      ? (state.lang === "id" ? `Sekitar ${state.seed.title}` : `Around ${state.seed.title}`)
      : (state.lang === "id" ? "Lab gagal disusun" : "Unable to build lab");
    dom.labContent.innerHTML = renderError(error.message, { lang: state.lang });
    dom.labContent.removeAttribute("aria-busy");
    if (!state.seed) {
      dom.seedPanel.innerHTML = renderSeedError(state.lang === "id" ? "Lagu ini tidak bisa dibaca dari Deezer." : "This song could not be read from Deezer.");
    }
    updateWaveControls();
  }
}

function loadChart() {
  dom.heroCard.innerHTML = `
    <div class="hero-card-loading" aria-busy="true">
      <div class="skeleton skeleton-cover"></div>
      <div class="skeleton skeleton-line wide"></div>
      <div class="skeleton skeleton-line"></div>
      <div class="skeleton skeleton-button"></div>
    </div>
  `;
  dom.quickSeeds.hidden = true;
  getChart()
    .then((chart) => {
      state.chart = chart;
      if (!chart.length) {
        dom.heroCard.innerHTML = renderHeroError(state.lang === "id" ? "Chart Deezer sedang kosong." : "Deezer chart is currently empty.", state.lang);
        return;
      }
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 0);
      const day = Math.floor((now - start) / 86_400_000);
      state.chartIndex = day % chart.length;
      const seed = chart[state.chartIndex];
      dom.heroCard.innerHTML = renderHeroCard(seed, state.lang);
      const quick = chart.filter((_, index) => index !== state.chartIndex).slice(0, 5);
      dom.quickList.innerHTML = renderQuickSeeds(quick, state.lang);
      dom.quickSeeds.hidden = !quick.length;
    })
    .catch(() => {
      dom.heroCard.innerHTML = renderHeroError(state.lang === "id" ? "Deezer tidak merespons." : "Deezer is not responding.", state.lang);
    });
}

function handleAction(element, event) {
  const action = element.dataset.action;
  if (action === "toggle-lang") {
    toggleLang();
    return;
  }
  if (action === "open-auth") {
    openAuthModal("login");
    return;
  }
  if (action === "close-auth") {
    closeAuthModal();
    return;
  }
  if (action === "switch-to-register") {
    switchAuthTab("register");
    return;
  }
  if (action === "switch-to-login") {
    switchAuthTab("login");
    return;
  }
  if (action === "toggle-user-menu") {
    if (dom.userMenuDropdown) {
      dom.userMenuDropdown.hidden = !dom.userMenuDropdown.hidden;
    }
    return;
  }
  if (action === "logout") {
    handleLogout();
    return;
  }
  if (action === "sync-now") {
    handleSyncNow();
    return;
  }
  if (action === "toggle-pass") {
    togglePasswordVisibility(element.dataset.target, element);
    return;
  }
  if (action === "use-seed") {
    openTrack(element.dataset.trackId, { scroll: true });
    return;
  }
  if (action === "pick-search") {
    pickSearch(Number(element.dataset.index));
    return;
  }
  if (action === "retry-search") {
    executeSearch(state.search.q);
    return;
  }
  if (action === "clear-search") {
    dom.searchInput.value = "";
    dom.searchClear.hidden = true;
    closeSearch();
    dom.searchInput.focus();
    return;
  }
  if (action === "focus-search") {
    focusSearch();
    return;
  }
  if (action === "open-collection") {
    openCollection();
    return;
  }
  if (action === "toggle-theme") {
    toggleTheme();
    return;
  }
  if (action === "close-collection") {
    dom.collectionDialog.close();
    return;
  }
  if (action === "copy-link") {
    copyLink();
    return;
  }
  if (action === "set-view") {
    setView(element.dataset.view);
    return;
  }
  if (action === "set-method") {
    setMethod(element.dataset.method);
    return;
  }
  if (action === "pick-method" || action === "try-method") {
    const id = element.dataset.method;
    const method = methodInfo(id);
    if (!method) return;
    if (!state.lab) {
      setMethod(id, { focusTab: false });
      const mName = DICT[state.lang]?.methods?.[id]?.name || method.name;
      showToast(`${mName} ${state.lang === "id" ? "aktif. Pilih lagu dulu." : "active. Select a track first."}`);
      focusSearch();
      return;
    }
    setView("reco");
    setMethod(id, { scroll: true });
    return;
  }
  if (action === "toggle-compare") {
    toggleCompare(element.dataset.method);
    return;
  }
  if (action === "apply-preset") {
    applyPreset(element.dataset.preset);
    return;
  }
  if (action === "play-track") {
    playFrom(element.dataset.queue, element.dataset.trackId, element.dataset.method);
    return;
  }
  if (action === "like-track") {
    toggleLike(findTrack(element.dataset.trackId));
    return;
  }
  if (action === "dislike-track") {
    toggleDislike(findTrack(element.dataset.trackId));
    return;
  }
  if (action === "focus-track") {
    setFocus(element.dataset.trackId);
    return;
  }
  if (action === "clear-focus") {
    state.focusId = null;
    resetPrefetch();
    if (state.lab) renderCurrentView();
    updateUrl();
    return;
  }
  if (action === "hide-artist") {
    hideArtist(element.dataset.artistId, element.dataset.artist);
    return;
  }
  if (action === "toggle-parts") {
    const id = String(element.dataset.trackId);
    const panel = document.querySelector(`[data-parts-for="${id}"]`);
    if (panel) {
      panel.hidden = !panel.hidden;
      element.setAttribute("aria-expanded", String(!panel.hidden));
    }
    if (state.openParts.has(id)) state.openParts.delete(id);
    else state.openParts.add(id);
    return;
  }
  if (action === "seed-track") {
    seedTrack(element.dataset.trackId);
    return;
  }
  if (action === "remove-like") {
    removeLike(element.dataset.trackId);
    return;
  }
  if (action === "remove-dislike") {
    removeDislike(element.dataset.trackId);
    return;
  }
  if (action === "remove-hidden-artist") {
    removeHiddenArtist(element.dataset.trackId);
    return;
  }
  if (action === "remove-history") {
    removeHistory(element.dataset.trackId);
    return;
  }
  if (action === "clear-likes") {
    clearLikes();
    return;
  }
  if (action === "clear-history") {
    clearHistory();
    return;
  }
  if (action === "retry-lab") {
    if (state.seedId) openTrack(state.seedId, { force: true, wave: state.wave, focusId: state.focusId });
    else focusSearch();
    return;
  }
  if (action === "refresh-wave") {
    refreshLab();
    return;
  }
  if (action === "retry-chart") {
    loadChart();
    return;
  }
  if (action === "use-taste") {
    useTaste();
    return;
  }
}

function handleDocumentClick(event) {
  if (!(event.target instanceof Element)) return;
  const actionElement = event.target.closest("[data-action]");
  if (actionElement) handleAction(actionElement, event);
  if (!event.target.closest(".search") && state.search.status !== "idle") {
    closeSearch();
  }
  if (!event.target.closest("#nav-user-wrap") && dom.userMenuDropdown && !dom.userMenuDropdown.hidden) {
    dom.userMenuDropdown.hidden = true;
  }
}

function handleViewTabsKeydown(event) {
  const tab = event.target.closest("[data-view]");
  if (!tab) return;
  const tabs = [...dom.viewTabs.querySelectorAll("[data-view]")];
  const index = tabs.indexOf(tab);
  let next = null;
  if (event.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
  else if (event.key === "ArrowLeft") next = tabs[(index - 1 + tabs.length) % tabs.length];
  else if (event.key === "Home") next = tabs[0];
  else if (event.key === "End") next = tabs[tabs.length - 1];
  if (!next) return;
  event.preventDefault();
  setView(next.dataset.view, { focusTab: true });
}

function handleMethodTabsKeydown(event) {
  const tab = event.target.closest(".method-tab");
  if (!tab || !state.lab) return;
  const ids = state.lab.methods.map((method) => method.id);
  const index = ids.indexOf(tab.dataset.method);
  let nextId = null;
  if (event.key === "ArrowRight") nextId = ids[(index + 1) % ids.length];
  else if (event.key === "ArrowLeft") nextId = ids[(index - 1 + ids.length) % ids.length];
  else if (event.key === "Home") nextId = ids[0];
  else if (event.key === "End") nextId = ids[ids.length - 1];
  if (!nextId) return;
  event.preventDefault();
  setMethod(nextId, { focusTab: true });
}

function init() {
  applyTheme(loadTheme());
  applyLang(state.lang);
  updateLikeCounts();
  updateViewTabs();
  dom.searchClear.hidden = true;
  renderMethodPicker();

  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const tag = target?.tagName?.toLowerCase();
    const isInput = tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable;

    if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      if (isInput) return;
      event.preventDefault();
      focusSearch();
      return;
    }

    if (event.code === "Space" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      if (isInput) return;
      const toggle = document.getElementById("player-toggle");
      const playerEl = document.getElementById("player");
      if (toggle && playerEl && !playerEl.hidden) {
        event.preventDefault();
        toggle.click();
      }
      return;
    }

    if ((event.key === "m" || event.key === "M") && !event.metaKey && !event.ctrlKey && !event.altKey) {
      if (isInput) return;
      const playerEl = document.getElementById("player");
      if (playerEl && !playerEl.hidden) {
        event.preventDefault();
        player.toggleMute();
      }
      return;
    }

    if ((event.key === "[" || event.key === "]") && !event.metaKey && !event.ctrlKey && !event.altKey) {
      if (isInput) return;
      const playerEl = document.getElementById("player");
      if (playerEl && !playerEl.hidden) {
        event.preventDefault();
        player.setVolume(event.key === "]" ? 0.05 : -0.05);
      }
      return;
    }
  });

  dom.searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (state.search.active >= 0 && state.search.results.length) {
      pickSearch(state.search.active);
      return;
    }
    if (state.search.results.length) {
      pickSearch(0);
      return;
    }
    if (state.search.q.length >= 2) executeSearch(state.search.q);
  });

  dom.searchInput.addEventListener("input", () => {
    const value = dom.searchInput.value;
    dom.searchClear.hidden = !value;
    runSearch(value);
  });
  dom.searchInput.addEventListener("keydown", handleSearchKeydown);

  dom.viewTabs.addEventListener("keydown", handleViewTabsKeydown);
  dom.labContent.addEventListener("keydown", handleMethodTabsKeydown);

  document.addEventListener("input", (event) => {
    if (!(event.target instanceof Element)) return;
    const input = event.target.closest("[data-weight-id]");
    if (input) onWeightInput(input);
  });

  dom.collectionDialog.addEventListener("click", (event) => {
    if (event.target === dom.collectionDialog) dom.collectionDialog.close();
  });

  dom.authDialog?.addEventListener("click", (event) => {
    if (event.target === dom.authDialog) closeAuthModal();
  });

  dom.loginForm?.addEventListener("submit", handleLoginSubmit);
  dom.registerForm?.addEventListener("submit", handleRegisterSubmit);
  dom.authTabLogin?.addEventListener("click", () => switchAuthTab("login"));
  dom.authTabRegister?.addEventListener("click", () => switchAuthTab("register"));
  const authTabsKeydown = (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const next = event.currentTarget === dom.authTabLogin ? dom.authTabRegister : dom.authTabLogin;
    if (!next) return;
    event.preventDefault();
    switchAuthTab(next === dom.authTabLogin ? "login" : "register");
    next.focus();
  };
  dom.authTabLogin?.addEventListener("keydown", authTabsKeydown);
  dom.authTabRegister?.addEventListener("keydown", authTabsKeydown);

  // Real-time field validation listeners
  dom.regUsernameInput?.addEventListener("input", () => {
    if (dom.regUserError && !dom.regUserError.hidden) {
      const err = validateUsername(dom.regUsernameInput.value);
      if (!err) clearFieldError(dom.regUsernameInput, dom.regUserError, true);
    }
  });

  dom.regUsernameInput?.addEventListener("blur", () => {
    if (dom.regUsernameInput.value.length > 0) {
      const err = validateUsername(dom.regUsernameInput.value);
      if (err) setFieldError(dom.regUsernameInput, dom.regUserError, err);
      else clearFieldError(dom.regUsernameInput, dom.regUserError, true);
    }
  });

  dom.regEmailInput?.addEventListener("input", () => {
    if (dom.regEmailError && !dom.regEmailError.hidden) {
      const err = validateEmail(dom.regEmailInput.value);
      if (!err) clearFieldError(dom.regEmailInput, dom.regEmailError, true);
    }
  });

  dom.regEmailInput?.addEventListener("blur", () => {
    if (dom.regEmailInput.value.length > 0) {
      const err = validateEmail(dom.regEmailInput.value);
      if (err) setFieldError(dom.regEmailInput, dom.regEmailError, err);
      else clearFieldError(dom.regEmailInput, dom.regEmailError, true);
    }
  });

  dom.regPasswordInput?.addEventListener("input", () => {
    if (dom.regPassError && !dom.regPassError.hidden) {
      const err = validatePassword(dom.regPasswordInput.value);
      if (!err) clearFieldError(dom.regPasswordInput, dom.regPassError, true);
    }
  });

  dom.regPasswordInput?.addEventListener("blur", () => {
    if (dom.regPasswordInput.value.length > 0) {
      const err = validatePassword(dom.regPasswordInput.value);
      if (err) setFieldError(dom.regPasswordInput, dom.regPassError, err);
      else clearFieldError(dom.regPasswordInput, dom.regPassError, true);
    }
  });

  dom.loginIdentInput?.addEventListener("input", () => {
    if (dom.loginIdentError && !dom.loginIdentError.hidden && dom.loginIdentInput.value.trim()) {
      clearFieldError(dom.loginIdentInput, dom.loginIdentError);
    }
  });

  dom.loginPasswordInput?.addEventListener("input", () => {
    if (dom.loginPassError && !dom.loginPassError.hidden && dom.loginPasswordInput.value) {
      clearFieldError(dom.loginPasswordInput, dom.loginPassError);
    }
  });

  // Check existing session
  fetchMe().then((user) => {
    if (user) {
      updateUserUI(user);
      if (user.data?.likes?.length && !state.likes.length) {
        state.likes = user.data.likes;
        saveLikes(state.likes);
        updateLikeCounts();
      }
    }
  });

  const params = new URLSearchParams(window.location.search);
  const track = Number(params.get("track"));
  const method = params.get("method");
  const view = params.get("view");
  const wave = Number(params.get("wave"));
  const focus = Number(params.get("focus"));
  if (METHOD_IDS.includes(method)) state.method = method;
  else state.method = loadMethod() || "sonic";
  if (VIEWS.includes(view)) state.view = view;
  updateViewTabs();
  updateMethodPicker();
  updateWaveControls();
  loadChart();

  if (Number.isSafeInteger(track) && track > 0) {
    openTrack(track, { wave: Number.isFinite(wave) ? wave : 0, focusId: Number.isFinite(focus) ? focus : null });
  } else {
    dom.emptyLab.hidden = false;
    dom.workspace.hidden = true;
  }
}

init();
