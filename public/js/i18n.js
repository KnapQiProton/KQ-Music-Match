export const LANGUAGES = ["en", "id"];
export const DEFAULT_LANG = "en";

export const DICT = {
  en: {
    // Header & Brand
    app_eyebrow: "Music similarity lab",
    app_title_html: "Seven ways to read <em>one song's</em> similarity.",
    app_lede:
      "Enter a song. KQ Music Match analyzes it through seven distinct methods, from sonic profiling to collaboration graphs. Compare outputs, blend weights, and see where algorithms agree or clash.",
    theme_dark: "Dark mode",
    theme_light: "Light mode",
    theme_switch_light: "Switch to light theme",
    theme_switch_dark: "Switch to dark theme",
    lang_toggle_label: "Switch language / Ganti bahasa",
    lang_current: "EN",

    // Search & Picker
    algo_picker_label: "Search with algorithm",
    signals_read: "Signals analyzed",
    search_placeholder: "Search songs or artists, e.g. Daft Punk",
    search_clear: "Clear search",
    search_hint: "Press / to focus. Enter opens first result. Multi-source data.",
    search_empty: "No matching songs found.",
    search_loading: "Searching...",
    search_error: "Search request failed. Please try again.",

    // Daily Seed & Quick Seeds
    daily_seed_title: "Featured seed of the day",
    daily_seed_change: "Pick another track",
    quick_seeds_label: "Or start from one of these:",

    // Workspace & Views
    tab_reco: "Recommendations",
    tab_compare: "Compare",
    tab_blend: "Blend",
    wave_button: "New wave",
    wave_restart: "Restart waves",
    wave_status: "Wave {wave} of {total}",
    wave_loading: "Building next wave...",
    empty_lab_title: "Start from one song.",
    empty_lab_desc:
      "Search for a song or pick one above to inspect how seven different recommendation engines read it.",

    // Methods
    methods: {
      sonic: {
        name: "Sonic Profile",
        short: "Tempo, energy, era, genre",
        reads: "Tempo, loudness, era, and genre.",
        desc: "Compares tempo, signal loudness, era, popularity, and genre. The closest approach to platform audio features, read from catalog metadata.",
        blind: "Lyrics, mood, and listener context.",
        formula: "0.75 x feature similarity + 0.25 x genre proximity",
      },
      graph: {
        name: "Collaboration Graph",
        short: "Artist graph & collaborators",
        reads: "Artist graph and collaborators.",
        desc: "Traces the artist graph: who neighbors whom and who shares tracks. Proximity on the graph typically indicates the same musical scene.",
        blind: "Acoustic similarity if two artists never intersect in the graph.",
        formula: "0.55 x graph + 0.20 x collaborator + 0.15 x same artist + 0.10 x audience",
      },
      colisten: {
        name: "Audience Overlap",
        short: "Fans also like overlap (Jaccard)",
        reads: "Fans also like overlap.",
        desc: "Calculates the Jaccard overlap between related artist lists. Shared neighbors strongly indicate overlapping audiences. It is the leanest collaborative filtering proxy.",
        blind: "Acoustic similarity, and artists lacking related artist listings.",
        formula: "0.75 x neighbor overlap (Jaccard) + 0.15 x direct neighbor + 0.10 x audience",
      },
      era: {
        name: "Timeline",
        short: "Release year, label, genre",
        reads: "Release year, record label, and genre.",
        desc: "Prioritizes release year proximity, record labels, and genre. Built to explore a specific vintage or record house, not just an aesthetic mood.",
        blind: "Modern tracks that sound identical but were released decades later.",
        formula: "0.55 x year proximity + 0.25 x genre + 0.20 x same label",
      },
      momentum: {
        name: "Momentum",
        short: "Rank, position, recency",
        reads: "Platform rank, top position, and recency.",
        desc: "Prioritizes high velocity: platform popularity ranks, artist top chart position, and recent releases. Mirrors engagement-driven charts.",
        blind: "Direct sonic similarity to the seed; evaluates velocity within candidate pool.",
        formula: "0.55 x rank + 0.25 x top position + 0.20 x recency",
      },
      wild: {
        name: "Wild",
        short: "Out-of-circle discovery & deep cuts",
        reads: "Distance, adjacent genres, and deep cuts.",
        desc: "Intentionally breaks out of the safe circle: further neighbors, adjacent genres, yet preserving quality. Designed to shatter repetitive filter bubbles.",
        blind: "Safe similarity; results are purposely adventurous.",
        formula: "0.38 x distance + 0.32 x adjacent genre + 0.22 x quality + 0.08 x deep cut",
      },
      taste: {
        name: "Your Taste",
        short: "Centroid of your liked songs",
        reads: "Average of your saved songs.",
        desc: "Calculates the mathematical center of songs you've saved in this browser, finding candidates closest to that centroid. Zero tracking, no server profile.",
        blind: "Rapidly shifting taste, and songs you haven't liked yet.",
        formula: "0.80 x taste center proximity + 0.20 x saved artists",
      },
    },

    // Method Meta Info
    results_count: "{count} results",
    candidates_count: "{count} candidates",
    likes_saved: "{count} likes saved",
    blind_to: "Blind to: ",
    locked_taste_title: "Your Taste is still locked.",
    locked_taste_desc:
      "This method requires at least two saved songs in your collection (currently {current} of 2). Like tracks with the heart icon to calculate your taste dynamically.",
    locked_colisten_title: "Audience overlap unavailable.",
    locked_colisten_desc:
      "Not enough related artist data was returned for this seed. Other methods are fully available.",
    btn_open_collection: "Open collection",
    btn_back_sonic: "Back to Sonic Profile",
    btn_try_wild: "Try Wild",
    btn_try_method: "Try this method",

    // Presets
    presets: {
      balanced: { name: "Balanced", note: "Seven methods balanced proportionally." },
      spotify: { name: "Spotify Discover", note: "Simulate Discover: sonic profile, co-listening, and taste." },
      youtube: { name: "YouTube Up-Next", note: "Simulate Up-Next: scene graph, collaborators, and session chains." },
      reels: { name: "Instagram / Reels Viral", note: "Simulate viral sounds: momentum, recency, and crossover." },
      close: { name: "Close", note: "Prioritize acoustic similarity, graph, and audience." },
      adventurous: { name: "Adventurous", note: "Give wide room for Wild and Your Taste." },
      hits: { name: "Hits", note: "Follow platform ranks and top artist slots." },
    },

    // Blend view
    blend_heading: "Custom Blend",
    blend_desc: "Adjust weights 0–100% for each available method, or choose a platform preset.",
    blend_active_of: "{coverage} of {active} active methods",
    blend_strongest: "strongest {name}",
    preset_label: "Presets:",

    // Compare view
    compare_intro: "Select 2 to 3 methods to view shared results among top 8.",
    compare_shared_summary: "{count} songs appear in multiple methods within top 8.",
    compare_shared_top: "Most frequent: {title} ({count} methods).",
    compare_no_shared: "No overlapping songs among top 8. This confirms each method reads different signals.",
    compare_all_methods: "Appears in all selected methods.",
    compare_also_in: "Also in {methods}.",
    compare_empty_col: "This method produced no candidates for this seed.",

    // Seed Panel
    seed_badge: "Current seed",
    bpm_label: "BPM",
    gain_label: "dB gain",
    seed_btn: "New seed",
    open_deezer: "Open in Deezer",
    open_spotify: "Open in Spotify",
    open_youtube: "Open in YouTube Music",

    // Action buttons & Tooltips
    play_preview: "Play preview of {title} by {artist}",
    preview_unavailable: "Preview unavailable for {title}",
    like_save: "Save {title} to collection",
    like_remove: "Remove {title} from collection",
    seed_make: "Set {title} as new seed",
    score_label: "score",

    // Collection Dialog
    collection_title: "Your Collection",
    collection_saved_tab: "Saved ({count})",
    collection_history_tab: "History ({count})",
    collection_empty_saved: "No saved tracks yet. Click the heart icon on any song.",
    collection_empty_history: "No listening history yet.",
    clear_history_btn: "Clear history",
    close_dialog: "Close",

    // Player
    player_prev: "Previous",
    player_play: "Play",
    player_pause: "Pause",
    player_next: "Next",
    player_close: "Close player",
    player_pos: "Preview position",

    // Methods Section Accordion
    methods_eyebrow: "Methods",
    methods_title: "Seven ways to measure proximity.",
    methods_desc:
      "There is no single correct algorithm. Each method explores a different dimension, and every one has blind spots. That is why comparing them reveals deeper patterns.",
    methods_score_note:
      "Scores 0 to 100 represent relative similarity among candidates, not absolute probabilities.",
    formula_label: "Formula",
    blind_label: "Blind to",

    // Notes Section
    notes_eyebrow: "Notes & Limitations",
    notes_heading: "What you should know.",
    notes_item_1:
      "Multi-source candidates: Deezer catalog (metadata & 30s previews), YouTube Music Up-Next session chains, Instagram Reels / TikTok viral trend index, and direct Spotify catalog matching.",
    notes_item_2:
      "Platform presets in Blend (Spotify Discover, YouTube Up-Next, Instagram Reels Viral) simulate the signal priorities of each respective platform.",
    notes_item_3: "Audio previews are 30 seconds. If a preview is unavailable, playback is disabled.",
    notes_item_4:
      "Likes, history, weights, and language preferences are stored locally in your browser. No account, zero tracking.",
    notes_item_5:
      "BPM and gain may be absent for some indie/vintage tracks. When missing, Sonic Profile shifts weight to genre and era.",

    // Footer
    footer_tagline: "Music similarity lab. Built to dissect musical taste, not replace it.",
    footer_nav_lab: "Lab",
    footer_nav_methods: "Methods",
    footer_nav_collection: "Collection",
    footer_nav_api: "Deezer API",
    footer_nav_top: "Back to top",
    footer_fine: "Song data & audio previews: Deezer. KQ Music Match is an independent open exploration lab.",

    // Player
    player_label: "Audio preview player",
    player_prev: "Previous preview",
    player_next: "Next preview",
    player_close: "Close player",
    player_progress: "Preview position",
    player_volume: "Volume",
    player_mute: "Mute",
    player_unmute: "Unmute",
    player_volume_level: "Volume: {level}%",
    preview_empty_list: "No tracks with audio previews in this list.",
    preview_unplayable: "Preview cannot be played right now.",
    preview_none_available: "This list has no playable previews.",
    preview_deezer_failed: "Audio preview failed to load from Deezer. Try another song.",

    // Auth & Account
    auth_eyebrow: "KQ Music Match Account",
    auth_title_login: "Sign in to your library",
    auth_title_register: "Create your account",
    nav_sign_in: "Sign in",
    nav_account: "Account",
    nav_sign_out: "Sign out",
    nav_sync_library: "Sync library",
    cloud_synced: "Cloud library synced",
    login_tab: "Sign in",
    register_tab: "Create account",
    label_ident: "Username or email",
    label_user: "Username",
    label_email: "Email address",
    label_display: "Display name (optional)",
    label_pass: "Password",
    hint_user: "2–30 characters (letters, numbers, spaces, dots)",
    subtext_no_account: "Don't have an account yet?",
    subtext_create_now: "Create one now",
    subtext_has_account: "Already have an account?",
    subtext_login_here: "Sign in here",
    login_success: "Welcome back, {name}!",
    register_success: "Account created! Welcome, {name}.",
    logout_success: "Signed out successfully.",
    sync_success: "Library synced to your account.",
    err_user_required: "Username is required.",
    err_user_length: "Username must be between 2 and 30 characters.",
    err_user_spaces: "Username may contain letters, numbers, spaces, dots, hyphens, and underscores.",
    err_user_format: "Only letters, numbers, spaces, dots, and hyphens/underscores are allowed.",
    err_user_taken: "This username is already taken. Please choose another.",
    err_email_required: "Email address is required.",
    err_email_format: "Please enter a valid email address (e.g. name@domain.com).",
    err_email_taken: "An account with this email address already exists.",
    err_pass_required: "Password is required.",
    err_pass_length: "Password must be at least 8 characters long.",
    err_ident_required: "Please enter your username or email.",
    err_login_invalid: "Invalid username/email or password.",
    err_general: "Something went wrong. Please check your information and try again.",
  },

  id: {
    // Header & Brand
    app_eyebrow: "Lab kemiripan musik",
    app_title_html: "Tujuh cara membaca <em>kemiripan</em> satu lagu.",
    app_lede:
      "Masukkan satu lagu. KQ Music Match membacanya lewat tujuh metode, dari profil sonik sampai graph kolaborasi. Bandingkan hasilnya, campur bobotnya, dan lihat di mana algoritma itu sepakat atau bertengkar.",
    theme_dark: "Mode gelap",
    theme_light: "Mode terang",
    theme_switch_light: "Ganti ke tema terang",
    theme_switch_dark: "Ganti ke tema gelap",
    lang_toggle_label: "Ganti bahasa / Switch language",
    lang_current: "ID",

    // Search & Picker
    algo_picker_label: "Cari dengan algoritma",
    signals_read: "Yang dibaca",
    search_placeholder: "Cari lagu atau artis, misalnya Daft Punk",
    search_clear: "Bersihkan pencarian",
    search_hint: "Tekan / untuk fokus. Enter membuka hasil pertama. Data multi-source.",
    search_empty: "Tidak ada lagu yang cocok.",
    search_loading: "Mencari...",
    search_error: "Pencarian ke Deezer gagal. Coba lagi sebentar.",

    // Daily Seed & Quick Seeds
    daily_seed_title: "Lagu pilihan hari ini",
    daily_seed_change: "Ganti lagu pilihan",
    quick_seeds_label: "Atau mulai dari salah satu lagu ini:",

    // Workspace & Views
    tab_reco: "Rekomendasi",
    tab_compare: "Bandingkan",
    tab_blend: "Racikan",
    wave_button: "Gelombang baru",
    wave_restart: "Ulang gelombang",
    wave_status: "Gelombang {wave} dari {total}",
    wave_loading: "Menyusun gelombang baru...",
    empty_lab_title: "Mulai dari satu lagu.",
    empty_lab_desc:
      "Cari lagu di atas atau pilih lagu rekomendasi untuk melihat bagaimana tujuh metode membacanya.",

    // Methods
    methods: {
      sonic: {
        name: "Profil Sonik",
        short: "Tempo, energi, era, genre",
        reads: "Tempo, energi, era, dan genre.",
        desc: "Membandingkan tempo, kekerasan sinyal, era, popularitas, dan genre. Pendekatan paling dekat dengan fitur audio platform dari metadata.",
        blind: "Lirik, mood, dan konteks pendengar.",
        formula: "0.75 x kemiripan fitur + 0.25 x kedekatan genre",
      },
      graph: {
        name: "Jejak Kolaborasi",
        short: "Graph artis & kolaborator",
        reads: "Graph artis dan kolaborator.",
        desc: "Membaca graph artis: siapa bertetangga dengan siapa dan siapa ikut di track yang sama. Dekat di graph biasanya berarti satu skena.",
        blind: "Kemiripan bunyi kalau dua artis tidak pernah bersinggungan di graph.",
        formula: "0.55 x graph + 0.20 x kolaborator + 0.15 x artis sama + 0.10 x audiens",
      },
      colisten: {
        name: "Penonton Sama",
        short: "Irisan fans also like (Jaccard)",
        reads: "Irisan fans also like.",
        desc: "Menghitung irisan daftar artis terkait dengan Jaccard. Banyak tetangga sama menandakan audiens beririsan. Ini sinyal collaborative filtering paling ramping.",
        blind: "Kedekatan bunyi, dan artis yang belum punya daftar terkait.",
        formula: "0.75 x irisan tetangga (Jaccard) + 0.15 x tetangga langsung + 0.10 x audiens",
      },
      era: {
        name: "Linimasa",
        short: "Tahun rilis, label, genre",
        reads: "Tahun rilis, label, dan genre.",
        desc: "Mengutamakan kedekatan tahun rilis, label rekaman, dan genre. Cocok untuk memburu satu era atau satu rumah rekaman.",
        blind: "Lagu baru yang bunyinya mirip tapi keluar jauh setelah era seed.",
        formula: "0.55 x kedekatan tahun + 0.25 x genre + 0.20 x label sama",
      },
      momentum: {
        name: "Momentum",
        short: "Rank, posisi, kebaruan",
        reads: "Rank Deezer, posisi teratas, dan kebaruan.",
        desc: "Mengutamakan yang sedang melesat: rank Deezer, tren video pendek/Reels, posisi daftar teratas artis, dan kebaruan rilis.",
        blind: "Kemiripan langsung dengan seed; hanya membaca kecepatan lingkaran kandidat.",
        formula: "0.55 x rank + 0.25 x posisi teratas + 0.20 x kebaruan",
      },
      wild: {
        name: "Liar",
        short: "Keluar dari lingkaran dekat & deep cut",
        reads: "Jarak, genre bersebelahan, dan deep cut.",
        desc: "Sengaja mencari yang tidak terlalu dekat: tetangga jauh, genre bersebelahan, tapi tetap berkualitas untuk memecah echo chamber.",
        blind: "Kedekatan yang aman; hasilnya memang dirancang berpetualang.",
        formula: "0.38 x jarak + 0.32 x genre bersebelahan + 0.22 x kualitas + 0.08 x deep cut",
      },
      taste: {
        name: "Selera Kamu",
        short: "Rata-rata lagu yang disimpan",
        reads: "Rata-rata lagu yang kamu simpan.",
        desc: "Menghitung pusat dari lagu-lagu yang kamu simpan di browser ini, lalu mencari kandidat yang paling dekat dengan pusat itu. Tanpa akun atau profil server.",
        blind: "Selera yang berubah cepat, dan lagu yang belum pernah kamu simpan.",
        formula: "0.80 x pusat selera + 0.20 x artis tersimpan",
      },
    },

    // Method Meta Info
    results_count: "{count} hasil",
    candidates_count: "{count} kandidat",
    likes_saved: "{count} like tersimpan",
    blind_to: "Buta terhadap: ",
    locked_taste_title: "Selera Kamu masih terkunci.",
    locked_taste_desc:
      "Metode ini butuh minimal dua lagu yang kamu simpan di browser (sekarang {current} dari 2). Simpan lagu lewat ikon hati untuk menghitung ulang.",
    locked_colisten_title: "Irisan audiens tidak bisa dihitung.",
    locked_colisten_desc:
      "Deezer tidak memberi daftar artis terkait yang cukup untuk lagu ini. Metode lain tetap bisa dibaca.",
    btn_open_collection: "Buka koleksi",
    btn_back_sonic: "Kembali ke Profil Sonik",
    btn_try_wild: "Coba Liar",
    btn_try_method: "Coba metode ini",

    // Presets
    presets: {
      balanced: { name: "Seimbang", note: "Tujuh metode dengan porsi yang wajar." },
      spotify: { name: "Spotify Discover", note: "Simulasi Discover: irisan profil sonik, co-listening, dan selera." },
      youtube: { name: "YouTube Up-Next", note: "Simulasi Up-Next: jejak kolaborasi skena dan rantai video terkait." },
      reels: { name: "Instagram / Reels Viral", note: "Simulasi sound viral: momentum tinggi, kebaruan, dan crossover liar." },
      close: { name: "Dekat", note: "Utamakan bunyi, graph, dan audiens yang mirip." },
      adventurous: { name: "Petualang", note: "Beri ruang untuk Liar dan Selera Kamu." },
      hits: { name: "Hits", note: "Ikuti rank dan posisi di daftar teratas." },
    },

    // Blend view
    blend_heading: "Racikan Bobot",
    blend_desc: "Atur bobot 0–100% untuk tiap metode yang tersedia, atau pilih salah satu preset.",
    blend_active_of: "{coverage} dari {active} metode aktif",
    blend_strongest: "terkuat {name}",
    preset_label: "Preset:",

    // Compare view
    compare_intro: "Pilih 2 sampai 3 metode untuk melihat irisan hasilnya di 8 teratas.",
    compare_shared_summary: "{count} lagu muncul di lebih dari satu metode dari 8 teratas.",
    compare_shared_top: "Paling banyak: {title} ({count} metode).",
    compare_no_shared: "Tidak ada lagu yang muncul di lebih dari satu metode dari 8 teratas. Ini menunjukkan tiap metode membaca sisi berbeda.",
    compare_all_methods: "Muncul di semua metode terpilih.",
    compare_also_in: "Juga di {methods}.",
    compare_empty_col: "Metode ini tidak punya hasil untuk lagu ini.",

    // Seed Panel
    seed_badge: "Lagu seed",
    bpm_label: "BPM",
    gain_label: "dB gain",
    seed_btn: "Jadikan seed",
    open_deezer: "Buka di Deezer",
    open_spotify: "Buka di Spotify",
    open_youtube: "Buka di YouTube Music",

    // Action buttons & Tooltips
    play_preview: "Putar preview {title} oleh {artist}",
    preview_unavailable: "Preview tidak tersedia untuk {title}",
    like_save: "Simpan {title} ke koleksi",
    like_remove: "Hapus {title} dari koleksi",
    seed_make: "Jadikan {title} seed baru",
    score_label: "skor",

    // Collection Dialog
    collection_title: "Koleksi Kamu",
    collection_saved_tab: "Disimpan ({count})",
    collection_history_tab: "Riwayat ({count})",
    collection_empty_saved: "Belum ada lagu yang disimpan. Klik ikon hati pada lagu mana pun.",
    collection_empty_history: "Belum ada riwayat lagu.",
    clear_history_btn: "Hapus semua riwayat",
    close_dialog: "Tutup",

    // Player
    player_prev: "Sebelumnya",
    player_play: "Putar",
    player_pause: "Jeda",
    player_next: "Berikutnya",
    player_close: "Tutup pemutar",
    player_pos: "Posisi preview",

    // Methods Section Accordion
    methods_eyebrow: "Metode",
    methods_title: "Tujuh cara membaca kedekatan.",
    methods_desc:
      "Tidak ada satu algoritma yang benar. Tiap metode di bawah ini melihat sisi yang berbeda, dan semuanya punya titik buta. Itu sebabnya hasilnya bisa dibandingkan.",
    methods_score_note:
      "Skor 0 sampai 100 adalah kemiripan relatif di dalam kandidat, bukan probabilitas.",
    formula_label: "Rumus",
    blind_label: "Buta terhadap",

    // Notes Section
    notes_eyebrow: "Catatan",
    notes_heading: "Yang perlu kamu tahu.",
    notes_item_1:
      "Kandidat ditarik secara multi-source: katalog Deezer (metadata & preview 30s), rantai sesi Up-Next YouTube Music, indeks tren Instagram Reels / TikTok, serta tautan langsung Spotify.",
    notes_item_2:
      "Preset platform di Racikan (Spotify Discover, YouTube Up-Next, Instagram Reels Viral) mensimulasikan prioritas sinyal masing-masing platform.",
    notes_item_3: "Preview audio 30 detik diputar langsung via Deezer. Kalau preview tidak tersedia, tombol putar dimatikan.",
    notes_item_4:
      "Like, riwayat, bobot racikan, dan preferensi bahasa disimpan di localStorage browser ini. Tanpa akun, zero tracking.",
    notes_item_5:
      "BPM dan gain tidak selalu tersedia di semua katalog. Saat kosong, Profil Sonik menyeimbangkan bobot ke arah genre dan era.",

    // Footer
    footer_tagline: "Lab kemiripan musik. Dibuat untuk membedah selera, bukan menggantikannya.",
    footer_nav_lab: "Lab",
    footer_nav_methods: "Metode",
    footer_nav_collection: "Koleksi",
    footer_nav_api: "Deezer API",
    footer_nav_top: "Kembali ke atas",
    footer_fine: "Data lagu dan preview: Deezer. KQ Music Match adalah lab eksplorasi independen.",

    // Player
    player_label: "Pemutar preview",
    player_prev: "Preview sebelumnya",
    player_next: "Preview berikutnya",
    player_close: "Tutup pemutar",
    player_progress: "Posisi preview",
    player_volume: "Volume suara",
    player_mute: "Bisukan",
    player_unmute: "Bunyikan",
    player_volume_level: "Volume: {level}%",
    preview_empty_list: "Tidak ada lagu dengan preview di daftar ini.",
    preview_unplayable: "Preview tidak bisa diputar sekarang.",
    preview_none_available: "Daftar ini tidak punya preview yang bisa diputar.",
    preview_deezer_failed: "Preview dari Deezer gagal dimuat. Coba lagu lain.",

    // Auth & Account
    auth_eyebrow: "Akun KQ Music Match",
    auth_title_login: "Masuk ke perpustakaanmu",
    auth_title_register: "Buat akun baru",
    nav_sign_in: "Masuk",
    nav_account: "Akun",
    nav_sign_out: "Keluar",
    nav_sync_library: "Sinkronkan koleksi",
    cloud_synced: "Koleksi tersinkronisasi",
    login_tab: "Masuk",
    register_tab: "Daftar akun",
    label_ident: "Username atau email",
    label_user: "Username",
    label_email: "Alamat email",
    label_display: "Nama tampilan (opsional)",
    label_pass: "Kata sandi",
    hint_user: "2–30 karakter (huruf, angka, spasi, titik)",
    subtext_no_account: "Belum punya akun?",
    subtext_create_now: "Daftar sekarang",
    subtext_has_account: "Sudah punya akun?",
    subtext_login_here: "Masuk di sini",
    login_success: "Selamat datang kembali, {name}!",
    register_success: "Akun berhasil dibuat! Selamat datang, {name}.",
    logout_success: "Berhasil keluar dari akun.",
    sync_success: "Koleksi berhasil disinkronkan ke akun.",
    err_user_required: "Username wajib diisi.",
    err_user_length: "Username harus antara 2 hingga 30 karakter.",
    err_user_spaces: "Username boleh menggunakan huruf, angka, spasi, titik, strip, dan garis bawah.",
    err_user_format: "Hanya huruf, angka, spasi, titik, tanda hubung (-), dan garis bawah (_) yang diperbolehkan.",
    err_user_taken: "Username ini sudah terdaftar. Silakan pilih username lain.",
    err_email_required: "Alamat email wajib diisi.",
    err_email_format: "Masukkan format email yang valid (contoh: nama@domain.com).",
    err_email_taken: "Akun dengan alamat email ini sudah terdaftar.",
    err_pass_required: "Kata sandi wajib diisi.",
    err_pass_length: "Kata sandi minimal 8 karakter.",
    err_ident_required: "Masukkan username atau email Anda.",
    err_login_invalid: "Username/email atau kata sandi salah.",
    err_general: "Terjadi kesalahan. Silakan periksa kembali data Anda.",
  },
};

export function t(key, lang = DEFAULT_LANG, params = {}) {
  const currentLang = DICT[lang] ? lang : DEFAULT_LANG;
  let text = DICT[currentLang]?.[key] ?? DICT[DEFAULT_LANG]?.[key] ?? key;
  if (typeof text === "string" && params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
  }
  return text;
}

export function translateReason(reason, lang = DEFAULT_LANG) {
  if (!reason || lang === "id") return reason;

  // Patterns for Indonesian -> English translations
  let en = reason
    // Tempo
    .replace(/^Tempo ([\d.]+) dan ([\d.]+) BPM berdekatan\./, "Tempo $1 and $2 BPM are closely matched.")
    .replace(/^Tempo ([\d.]+) dan ([\d.]+) BPM masih satu denyut \(setengah atau dua kali\)\./, "Tempo $1 and $2 BPM share the same beat (half or double time).")
    .replace(/^Energi sinyal ([\d.-]+) dan ([\d.-]+) dB mirip\./, "Loudness energy $1 and $2 dB is very close.")
    // Genre
    .replace(/^Sama-sama (.*?) di metadata Deezer\./, "Both tagged as $1 in Deezer metadata.")
    .replace(/^Genre (.*?) masih satu rumpun dengan (.*?)\./, "Genre $1 is closely related to $2.")
    // Year
    .replace(/^Rilis (\d+), (\d+) tahun dari (\d+)\./, "Released $1, $2 years from $3.")
    .replace(/^Rilis (\d+), cuma (\d+) tahun dari (\d+)\./, "Released $1, just $2 years from $3.")
    .replace(/^Rilis (\d+), (\d+) tahun dari (\d+), genre masih dekat\./, "Released $1, $2 years from $3, adjacent genre.")
    .replace(/^Satu label \((.*?)\) dan rilis (\d+)\./, "Same record label ($1), released $2.")
    // Collaboration / Graph
    .replace(/^(.*?) sendiri ikut di track ini\./, "$1 directly collaborates on this track.")
    .replace(/^(.*?) ikut di track ini dan masih satu lingkaran dengan (.*?)\./, "$1 appears on this track and shares the same scene with $2.")
    .replace(/^Masih dari (.*?)\. Jalur aman, tapi bukan penemuan baru\./, "Also by $1. Safe match, but familiar territory.")
    .replace(/^(.*?) ada di urutan (\d+) artis terkait (.*?) di Deezer\./, "$1 ranks #$2 in related artists for $3.")
    .replace(/^Muncul di urutan #(\d+) rekomendasi Up-Next YouTube Music untuk (.*?)\./, "Ranks #$1 in YouTube Music Up-Next chain for $2.")
    .replace(/^Audiens (.*?) punya skala yang mirip dengan (.*?)\./, "$1 has a similar audience scale to $2.")
    // Colisten / Overlap
    .replace(/^(\d+) dari (\d+) tetangga artisnya sama dengan (.*?)\./, "$1 of $2 related neighbors overlap with $3.")
    .replace(/^Bertetangga langsung, tapi audiensnya hampir tidak beririsan\./, "Direct neighbor, but minimal shared audience.")
    .replace(/^Irisan audiensnya tipis\. Metode ini belum menemukan banyak kesamaan\./, "Slim audience overlap between both artists.")
    // Momentum / Viral
    .replace(/^Sedang tren di Instagram Reels \/ video pendek \(posisi #(\d+) di chart viral\)\./, "Trending on Instagram Reels / short video viral charts (rank #$1).")
    .replace(/^Rank Deezer (.*?), posisi (\d+) di daftar teratas (.*?)\./, "Deezer rank $1, position #$2 in top tracks for $3.")
    .replace(/^Rank Deezer (.*?) dan rilis (.*?)\./, "Deezer rank $1 and released in $2.")
    .replace(/^Data popularitas terbatas, skor diturunkan dari kebaruan rilis\./, "Limited popularity metrics, score derived from release recency.")
    // Wild
    .replace(/^Deep cut dari (.*?), bukan single yang biasa muncul di radio\./, "Deep cut from $1, beyond the standard radio singles.")
    .replace(/^Bukan tetangga terdekat \(urutan (\d+)\), tapi genre (.*?) masih bersebelahan\./, (_, rank, g) => `Distanced neighbor (rank #${rank}), but ${g === "nya" ? "the genre" : `genre ${g}`} is adjacent.`)
    .replace(/^Di luar lingkaran langsung, tapi masih nyambung lewat (.*?)\./, "Outside direct circle, connected via $1.")
    .replace(/^Sedikit keluar dari lingkaran dekat, dengan genre yang masih bisa nyambung\./, "Branching outside direct circle with connecting genre bridges.")
    // Taste
    .replace(/^Artis yang sudah kamu simpan, ditambah kedekatan fitur dengan (\d+) lagu lain\./, "Artist from your saved tracks, plus sonic proximity to $1 other songs.")
    .replace(/^Dekat dengan rata-rata (\d+) lagu yang kamu simpan, terutama di rumpun (.*?)\./, "Close to your average across $1 saved songs, especially in $2.")
    .replace(/^Dekat dengan rata-rata (\d+) lagu yang kamu simpan\./, "Close to the feature centroid of your $1 saved songs.")
    // Notes & specific phrases
    .replace(/Sebagian data BPM tidak tersedia, skor diturunkan dari fitur lain\./, "BPM data partially unavailable, score derived from other features.")
    .replace(/Deezer tidak memberi daftar artis terkait untuk seed ini\./, "Deezer returned no related artists for this seed.")
    .replace(/Simpan minimal dua lagu untuk membuka metode ini\./, "Save at least two songs to unlock this method.")
    .replace(/Metode ini belum tersedia\./, "This method is not yet available.")
    .replace(/Kombinasi tempo, era, dan popularitas paling dekat di kandidat ini\./, "Optimal combination of tempo, era, and popularity.")
    .replace(/Tahun rilis tidak lengkap, skor diturunkan dari genre dan label\./, "Incomplete release date, score derived from genre and label.")
    // Embedded phrase cleanups
    .replace(/([\d.]+) jt/g, "$1M")
    .replace(/tidak tersedia/g, "unavailable")
    .replace(/tahun tidak diketahui/g, "unknown release year")
    .replace(/satu genre/g, "the same genre")
    .replace(/genre yang berdekatan/g, "adjacent genres")
    .replace(/bersebelahan/g, "adjacent")
    .replace(/nya masih/g, "is still")
    .replace(/yang sama/g, "the same genre");

  return en;
}
