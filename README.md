# KQ Music Match 🎵

[![GitHub Pages](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-brightgreen?style=for-the-badge&logo=github)](https://knapqiproton.github.io/KQ-Music-Match/)
[![Node.js](https://img.shields.io/badge/Node.js-v20%2B-green?style=for-the-badge&logo=node.js)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-5.x-blue?style=for-the-badge&logo=express)](https://expressjs.com)
[![License](https://img.shields.io/badge/License-MIT-orange?style=for-the-badge)](LICENSE)

> **Multi-source music similarity laboratory.** Dissect and explore song similarity with seven transparent recommendation engines, 5D Sonic DNA visualization, and real-time audio previews.

🌐 **Live Demo:** [https://knapqiproton.github.io/KQ-Music-Match/](https://knapqiproton.github.io/KQ-Music-Match/)  
📦 **Repository:** [https://github.com/KnapQiProton/KQ-Music-Match](https://github.com/KnapQiProton/KQ-Music-Match)

---

## ✨ Features

- **7 Transparent Recommendation Algorithms:** Compare and blend diverse recommendation signals:
  1. **Sonic Profile (`sonic`):** BPM, loudness energy (dB), release era, duration, and genre proximity.
  2. **Collaboration Graph (`graph`):** Shared artists, producers, direct guest features, and scene connections.
  3. **Shared Audience (`colisten`):** Jaccard overlap of listener networks and fanbase similarity.
  4. **Release Era (`era`):** Time-machine matching across record labels, release years, and historical roots.
  5. **Viral Momentum (`momentum`):** Cross-platform trending signals across YouTube Music Up-Next, Instagram Reels, and Deezer global charts.
  6. **Wild Out-of-Circle (`wild`):** Anti-echo-chamber discovery that intentionally steps outside direct neighbors while preserving quality.
  7. **Your Taste (`taste`):** Centroid recalculation derived from your saved likes library.
- **5D Sonic DNA Radar:** Interactive SVG radar polygon displaying Tempo, Loudness, Era, Duration, and Popularity geometry for each seed track.
- **Multi-Algorithm Blend Matrix:** Adjust custom percentage weights across all 7 algorithms, or pick from curated presets (*Balanced, Spotify Discover, YouTube Up-Next, Instagram Reels Viral, Near, Adventurous, Hits*).
- **Full-Featured Audio Preview Player:** 30-second audio stream playback with live HTML5 Canvas audio spectrum visualizer, volume slider control with mute toggle, keyboard shortcuts, and MediaSession integration.
- **Bilingual Interface (English & Indonesian):** Seamless one-click language toggle (English default, Indonesian selectable).
- **Light & Dark Themes:** Glassmorphism UI with smooth CSS transitions and persistent theme storage.
- **Account & Cloud Library Sync:** Optional secure user authentication (salt + scrypt password hashing, minimum 8-character passwords, rate limiting, timing-safe equality, SHA-256 hashed session tokens, `httpOnly` cookie sessions) with cloud synchronization of likes, dislikes, hidden artists, history, and custom weights.
- **Negative Feedback & Focus:** Mark any result as "not for me" to remove it and teach Your Taste to move away from it, hide an artist entirely, or re-rank the current wave around a single "more like this" track without changing the seed.
- **Score Breakdowns:** Every result can expand its per-feature score contributions (tempo, genre, graph, Jaccard overlap, recency, and more) so each number can be checked, not just trusted.
- **Dual Deployment Architecture:**
  - **Full-Stack Node.js Mode:** Serves high-speed cached API proxies, YouTube Up-Next / Spotify scrapers, and persistent user databases.
  - **Static GitHub Pages Mode:** Fully functional client-side adapter utilizing Deezer JSONP and direct streaming—zero server infrastructure needed!

---

## 🚀 Quick Start (Local Development)

### Requirements
- **Node.js 20.x or newer** (tested on Node 20, 22, and 24)
- **npm** (included with Node.js)

### Installation & Run

```bash
# 1. Clone the repository
git clone https://github.com/KnapQiProton/KQ-Music-Match.git
cd KQ-Music-Match

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your web browser.

To run in production mode:
```bash
npm start
```

---

## 🧠 The 7 Algorithms Explained

| Algorithm | Primary Signals | Blind Spot |
| :--- | :--- | :--- |
| **Sonic Profile** | BPM, loudness gain (dB), era, duration, genre vector | Lyrics, emotional mood, listener demographics |
| **Collaboration Graph** | Related artist graph, co-credits, producer connections | Sound similarity between artists who never interacted |
| **Shared Audience** | Jaccard intersection of related artist fans | Sonic closeness, niche artists without related data |
| **Release Era** | Release year, record label catalog, root genres | Contemporary tracks that sound vintage |
| **Viral Momentum** | Deezer rank, top chart positions, Instagram Reels viral indices | Sonic similarity to the original seed |
| **Wild Discovery** | Distanced neighbors, adjacent genre bridges, deep cuts | Safe, conventional recommendations |
| **Your Taste** | Feature & genre centroid across your saved library | Rapidly changing taste, tracks you haven't liked yet |

Scores range from **0 to 100** as absolute weighted similarities for each method, so the same method's score stays comparable across waves. The Blend view additionally normalizes each method against its own top result before applying your weights. Expand any result to see its per-feature contributions.

---

## 📡 API Reference

When running the Node.js server (`server.js`):

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `GET /api/health` | `GET` | Health check & server status |
| `GET /api/chart` | `GET` | Daily seed tracks from global top charts |
| `GET /api/search?q=` | `GET` | Search tracks and artists |
| `GET /api/seed/:id` | `GET` | Detailed track profile, 5D features, and related artists |
| `POST /api/lab/:id` | `POST` | Generate 7 recommendation matrices for seed track with candidate waves. Body accepts `likes`, `wave`, `dislikes`, `hiddenArtistIds`, and optional `focusId` |
| `GET /api/lab/:id?wave=&focusId=` | `GET` | Same lab without likes; `hiddenArtists` accepts comma-separated artist IDs |
| `GET /api/audio/:id` | `GET` | Audio preview proxy with range requests and token refresh |
| `POST /api/auth/register` | `POST` | Create a user account (password minimum 8 characters). Sets an `httpOnly` session cookie; no token is returned in the body |
| `POST /api/auth/login` | `POST` | Authenticate and set the session cookie |
| `GET /api/auth/me` | `GET` | Fetch authenticated user profile & cloud library (cookie, or legacy Bearer token which is migrated to a cookie) |
| `POST /api/auth/sync` | `POST` | Synchronize saved likes, dislikes, hidden artists, history, and custom weights |

---

## 📁 Project Structure

```text
KQ-Music-Match/
├── server.js              # Express backend, Deezer & audio proxy, auth endpoints
├── package.json           # Project manifest and scripts
├── src/
│   ├── auth.js            # Cryptographic auth (scrypt, tokens, rate-limiting)
│   ├── deezer.js          # Deezer API client with token-bucket rate limiter & cache
│   ├── genres.js          # Genre taxonomy, canonical mapping & similarity matrices
│   ├── methods.js         # The 7 recommendation algorithm scoring engines
│   ├── lab.js             # Candidate pool orchestration & multi-wave lab builder
│   └── providers/
│       ├── spotify.js     # Spotify search discovery provider
│       ├── viral.js       # Short-video / Instagram Reels viral index
│       └── youtube.js     # YouTube Music Up-Next chain provider
├── public/                # Static frontend web application
│   ├── index.html         # Accessible HTML5 structure & SVG icon sprites
│   ├── styles.css         # Responsive glassmorphism visual design
│   ├── app.js             # UI state orchestration, events, search & auth handlers
│   └── js/
│       ├── auth.js        # Client authentication & session management
│       ├── clientLab.js   # Client-side fallback adapter for static GitHub Pages
│       ├── i18n.js        # English & Indonesian localization dictionaries
│       ├── player.js      # Audio preview player, volume controls & visualizer
│       ├── state.js       # App state, storage keys & unified API client
│       ├── ui.js          # Hero, seed card, 5D radar & collection components
│       └── views.js       # Recommendations, Compare, and Blend matrix views
├── scripts/
│   └── sync-client-copies.mjs # Keeps public/js copies of methods/genres in sync with src/
├── test/                  # Node test suite for scoring, waves, and auth
└── .github/
    └── workflows/
        └── deploy.yml     # Automated GitHub Pages CI/CD deployment workflow
```

---

## Developer scripts

```bash
npm test            # Scoring, wave, dedupe, and auth tests (node --test)
npm run sync:client # Copy src/methods.js and src/genres.js into public/js/
npm run check:client # Fail if the client copies drifted from src/
```

The static GitHub Pages build runs the same scoring engines in the browser through `public/js/clientLab.js`, so the copies above must stay identical to `src/`.

---

## ⌨️ Keyboard Shortcuts

- `/` : Focus search input
- `Enter` : Open first search result or submit
- `Escape` : Close search dropdown, dialog modals, or audio player
- `Space` : Play / pause current audio preview (when focused on player)
- `Arrow Left` / `Arrow Right` : Navigate recommendation tabs and seek audio

---

## 📄 License

This project is open-source under the [MIT License](LICENSE).

---

<p align="center">
  <b>KQ Music Match</b> • Built to dissect musical taste, not replace it.
</p>
