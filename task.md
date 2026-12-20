# Task: Browser Tetris-Like Game for Mobile Screens

Goal: Build a Tetris-style game that runs in mobile browsers (touch controls, portrait-first responsive layout).

## Phase 1 — Project Setup
- [ ] Create project structure: `index.html`, `css/style.css`, `js/` modules (board, pieces, input, render, audio, storage)
- [ ] Add mobile meta tags: `<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">`, `<meta name="theme-color">`
- [ ] Decide rendering approach: Canvas 2D (recommended for performance) vs DOM grid
- [ ] Set up local dev server for testing (e.g. `npx serve` or `python -m http.server`)
- [ ] Add `.gitignore` and version control

## Phase 2 — Core Game Logic (framework-free or simple engine)
- [ ] Define board: e.g. 10 columns × 20 rows (plus hidden spawn rows)
- [ ] Implement 7 tetromino pieces (I, O, T, S, Z, J, L) with rotation states
- [ ] Implement gravity: piece falls one row per tick; tick speed scales with level
- [ ] Implement collision detection (walls, floor, occupied cells)
- [ ] Implement piece movement: left/right/down, and hard drop
- [ ] Implement rotation (CW/CCW) with wall kicks (SRS kick table)
- [ ] Implement line clearing: detect full rows, remove them, shift rows down, score points
- [ ] Implement scoring: soft/hard drop points, line clear values, combo/back-to-back
- [ ] Implement levels: speed increase every N lines
- [ ] Implement game over detection (spawn blocked)
- [ ] Add "hold" piece slot and "next" queue (SRS 7-bag randomizer)
- [ ] Add ghost piece (shows landing position)

## Phase 3 — Mobile Layout & Rendering
- [ ] Portrait-first responsive design: board fills available height, HUD compact
- [ ] Scale canvas with `devicePixelRatio` for crisp rendering on high-DPI screens
- [ ] Fit board via CSS `width: min(100vw, calc(100vh * ratio))` style approach; test on multiple aspect ratios
- [ ] Safe-area insets: `env(safe-area-inset-*)` for notched devices
- [ ] Prevent page scroll/zoom/pull-to-refresh on touch (`touch-action: none`, `overscroll-behavior`)
- [ ] HUD layout: score, level, lines at top; controls or gesture hint area at bottom
- [ ] Handle orientation change / resize (recompute board size, keep game state)

## Phase 4 — Touch Controls
- [ ] Choose control scheme and implement BOTH (user can pick):
  - Swipe gestures: left/right swipe = move, down swipe = hard drop, tap = rotate, long-press = hold
  - On-screen buttons: ◀ ▼ ▶ + rotate/hold buttons
- [ ] Add swipe threshold and debounce so one gesture = one action
- [ ] Prevent double-tap zoom and text selection on UI
- [ ] Optional: tilt/gyro controls (deviceorientation) as an alternate mode

## Phase 5 — Game Feel & Polish
- [ ] Add animations: line clear flash, piece lock thud, score popup
- [ ] Add sound effects (move, rotate, clear, game over) with a mute toggle
- [ ] Respect autoplay policies: unlock audio on first user touch
- [ ] Add pause/resume (button + auto-pause on `visibilitychange` / blur)
- [ ] Add start screen, game-over screen with final score, restart button
- [ ] Add high score persistence via `localStorage`
- [ ] Haptic feedback via `navigator.vibrate` where supported (line clear, game over)

## Phase 6 — Testing on Real Devices
- [ ] Test on iOS Safari (portrait + landscape, notch safe area)
- [ ] Test on Android Chrome (various screen sizes/DPR)
- [ ] Verify touch responsiveness, no scroll/zoom interference
- [ ] Verify frame rate (target 60fps) and no layout shift on resize
- [ ] Test tab-switch behavior (pause, no runaway gravity)
- [ ] Run Lighthouse mobile audit; optimize assets if needed

## Phase 7 — Deployment
- [ ] Bundle/minify CSS + JS if multiple modules (optional; vanilla can ship as-is)
- [ ] Add PWA support for home-screen install: `manifest.json`, service worker, offline cache
- [ ] Deploy to static hosting (GitHub Pages / Netlify / Vercel)
- [ ] Serve over HTTPS (required for PWA + vibration APIs)
- [ ] Final cross-device smoke test before release

## Acceptance Criteria
- Game playable on a phone in portrait mode with no scrolling/zooming of the page
- All 7 pieces, rotation, wall kicks, hold, next queue, ghost piece, scoring, levels work
- Touch controls feel responsive (<100ms perceived latency)
- 60fps on mid-range mobile hardware
- High score persists across sessions
