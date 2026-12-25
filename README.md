# Dial (Web)

Adapted for the web from the imported Android repository (`Bell09/Usic`, based on **Dial** — a fork of **BitChord**). Licensed under **GNU GPL-3.0**; see `LICENSE` and `NOTICE.md`.

## Why Rewritten to Web
The AI Studio container runs Node.js 22 with no JDK, Gradle, or Android SDK, and the imported repository snapshot contained only the partial Android `app/` module. This Vite + React + TypeScript + Tailwind CSS web app preserves Dial's core visual identity, bundled fonts (`Allo`, `Metropolis`, `SF Pro Display`), logo mark, and primary features.

## Features
- **Home**: Mood badges (`Workout`, `Energize`, `Feel good`, `Relax`, `Autoplay`), Speed Dial / Mixes Dial / Artist Dial switcher, pin/unpin tiles, and **I'm Feeling Lucky**.
- **Now Playing**: Docked split view on desktop and expandable full-screen sheet on mobile with **YouTube Music**, **Apple Music**, and **Material You** layouts, word-synced lyrics, live visualizer, and queue.
- **Audio Effects (Web Audio API)**: Real-time Speed (`0.2x–2.0x`), Pitch Shift, Reverb, Muffle (low-pass filter), 8D Spatial Panning, Lock-to-song, and Carry-across-queue chain mode.
- **Equalizer**: Dynamic 2D tone pad (`Warm` / `Bright` / `Mid-Forward` / `Scooped`) plus Manual 7-band graphic EQ with presets and L/R Balance.
- **Library & Local Files**: Liked songs, playlist creation/deletion, and local audio file import (`MP3`, `FLAC`, `WAV`, `M4A`, `OGG`) routed through the live DSP chain.
- **Podcasts & RSS**: Shows, subscriptions, episode progress tracking, filters, and custom RSS show entry.
- **Replay / Stats**: Listening minutes, play counts, top tracks/artists, and hourly rhythm chart derived from local playback history.
- **Quick Themes & Customization**: One-tap **Default**, **Apple**, and **Google** presets, `Dark` / `Light` / `Vibrant` modes, `Glass` / `Frost` / `Solid` surfaces, progress bar styles (`Glow`, `Solid`, `Squiggle`), and `Squared` / `Circular` mini player shapes.

## Run Locally
```bash
npm install
npm run dev
```
The dev server listens on port `3000`.
