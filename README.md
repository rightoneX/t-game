# Tetris Mobile

A classic Tetris game built for **mobile screens in portrait orientation**. Runs in any modern browser — no build step, no dependencies, pure vanilla JavaScript + Canvas 2D.

## 🎮 Play

```bash
# any static server works, e.g.:
python3 -m http.server 8080
# then open http://localhost:8080 on your phone (same network) or desktop browser
```

Or just open `index.html` directly on desktop for keyboard testing.

## 📱 Controls

**Touch (on the board):**
| Gesture | Action |
|---|---|
| Swipe ← / → | Move piece |
| Swipe ↓ (fast, long) | Hard drop |
| Tap | Rotate (CW) |
| Long-press (~450ms) | Hold piece |

**On-screen buttons:** ◀ ▼ ▶ move / soft drop, ⟳ rotate, HOLD, and a full-width DROP button for hard drop.

**Keyboard (desktop testing):** ← → move · ↓ soft drop · ↑ rotate · Space hard drop · C hold · P pause.

## ✨ Features

- **Full SRS rotation** with wall kicks (proper separate kick tables for I-piece and JLSTZ pieces)
- **7-bag randomizer** — fair piece distribution
- **Hold piece** (once per piece) and next-piece awareness via bag
- **Ghost piece** showing landing position
- **Scoring per guideline**: 100/300/500/800 × level for 1–4 lines, combo bonus (50 × combo × level), soft drop +1/cell, hard drop +2/cell
- **Levels**: speed up every 10 lines (`dropInterval × 0.85` per level, min 80ms)
- **Mobile-first layout**: canvas scales by `devicePixelRatio`, respects safe-area insets (notch/home bar), no page scroll/zoom
- **Auto-pause** when the tab is hidden or loses focus
- **High score** persisted in `localStorage`
- **Haptics** via `navigator.vibrate` where supported
- PWA-ready (`manifest.json`, standalone display)

## 📁 Structure

```
index.html        # layout: HUD, board canvas, controls
css/style.css     # portrait flexbox layout, safe-area, touch-action: none
js/game.js        # single-file engine: state, SRS, input, rendering, loop
manifest.json      # PWA manifest
task.md            # original build plan / acceptance criteria
```

## 🧪 Testing

Core logic was smoke-tested headlessly in Node (piece definitions, wall collision incl. O-piece edge case, wall kicks, line-clear scoring, hard-drop floor landing). On-device checks remaining per `task.md`: iOS Safari notch, Android Chrome DPR scaling, 60fps on mid-range hardware.

## 🔧 Known scope

- Next-piece preview queue is bag-driven internally; on-screen "next" display not yet wired to the HUD
- No sound effects yet (planned in task.md phase 5)
- PWA icons/service worker not yet added
