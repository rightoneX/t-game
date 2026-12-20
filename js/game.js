(() => {
  'use strict';

  // ---------- Constants ----------
  const COLS = 10;
  const ROWS = 20;
  const HIDDEN_ROWS = 2; // spawn buffer above visible field
  const TOTAL_ROWS = ROWS + HIDDEN_ROWS;

  // SRS kick tables: key "from->to" with states 0,1(R),2,3(L); y is UP-positive here,
  // converted to grid coords (y grows down) at use time.
  const KICKS_JLSTZ = {
    '0->1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    '1->0': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
    '1->2': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
    '2->1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    '2->3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    '3->2': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    '3->0': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    '0->3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
  };
  const KICKS_I = {
    '0->1': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
    '1->0': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
    '1->2': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
    '2->1': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
    '2->3': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
    '3->2': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
    '3->0': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
    '0->3': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
  };

  // Piece shapes as rotation-state cell lists (state = number of CW rotations from spawn).
  // Coordinates in a bounding box, y grows down (grid convention).
  const SHAPES = {
    I: [
      [[0,1],[1,1],[2,1],[3,1]],
      [[2,0],[2,1],[2,2],[2,3]],
      [[0,2],[1,2],[2,2],[3,2]],
      [[1,0],[1,1],[1,2],[1,3]],
    ],
    O: [
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
    ],
    T: [
      [[1,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[2,1],[1,2]],
      [[1,0],[0,1],[1,1],[1,2]],
    ],
    S: [
      [[1,0],[2,0],[0,1],[1,1]],
      [[1,0],[1,1],[2,1],[2,2]],
      [[1,1],[2,1],[0,2],[1,2]],
      [[0,0],[0,1],[1,1],[1,2]],
    ],
    Z: [
      [[0,0],[1,0],[1,1],[2,1]],
      [[2,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[2,2],[3,2]].map(c=>[c[0],c[1]]),
      [[1,0],[0,1],[1,1],[0,2]],
    ],
    J: [
      [[0,0],[0,1],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[1,2]],
      [[0,1],[1,1],[2,1],[2,2]],
      [[1,0],[1,1],[0,2],[1,2]],
    ],
    L: [
      [[2,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[1,2],[2,2]],
      [[0,1],[1,1],[2,1],[0,2]],
      [[0,0],[1,0],[1,1],[1,2]],
    ],
  };
  // fix Z state 2 properly (guideline: bottom row shifted)
  SHAPES.Z[2] = [[0,1],[1,1],[1,2],[2,2]];

  const COLORS = {
    I: '#00f0f0', O: '#f0f000', T: '#a000f0',
    S: '#00f000', Z: '#f00000', J: '#0000f0', L: '#f0a000',
  };
  const TYPES = Object.keys(SHAPES);

  // Scoring per guideline: 100/300/500/800 * level, combo 50*combo*level
  const LINE_SCORES = [0, 100, 300, 500, 800];

  // ---------- DOM ----------
  const boardCanvas = document.getElementById('board');
  const ctx = boardCanvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const linesEl = document.getElementById('lines');
  const levelEl = document.getElementById('level');
  const bestEl = document.getElementById('best');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayMsg = document.getElementById('overlay-msg');

  // ---------- State ----------
  let grid, current, nextQueue, bag = [];
  let holdType = null, holdUsed = false;
  let score = 0, lines = 0, level = 1, combo = -1;
  let best = parseInt(localStorage.getItem('tetris_best') || '0', 10);
  let dropInterval = 1000, dropTimer = 0, lastTime = 0;
  let running = false, paused = false, gameOver = false;
  let cellSize = 0;

  bestEl.textContent = best;

  // ---------- Bag randomizer (7-bag) ----------
  function refillBag() {
    bag = TYPES.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }

  function makePiece(type) {
    return { type, rot: 0, x: type === 'I' || type === 'O' ? 3 : 3, y: 0 };
  }

  function spawnPiece(type) {
    const p = makePiece(type);
    // spawn at top; I/O centered, others rounded left already by shape coords
    if (collides(p, p.x, p.y)) {
      triggerGameOver();
      return null;
    }
    return p;
  }

  function nextFromQueue() {
    if (bag.length === 0) refillBag();
    return bag.pop();
  }

  // ---------- Collision ----------
  function cellsOf(piece, rot, px, py) {
    const shape = SHAPES[piece.type][rot];
    return shape.map(([cx, cy]) => [px + cx, py + cy]);
  }

  function collides(piece, px, py, rot) {
    const r = rot === undefined ? piece.rot : rot;
    for (const [cx, cy] of cellsOf(piece, r, px, py)) {
      if (cx < 0 || cx >= COLS || cy >= TOTAL_ROWS) return true;
      if (cy >= 0 && grid[cy][cx]) return true;
    }
    return false;
  }

  // ---------- Movement ----------
  function tryMove(dx, dy) {
    if (!current || collides(current, current.x + dx, current.y + dy)) return false;
    current.x += dx;
    current.y += dy;
    return true;
  }

  function tryRotate(dir) {
    if (!current || current.type === 'O') return;
    const from = current.rot;
    const to = (from + dir + 4) % 4;
    const table = current.type === 'I' ? KICKS_I : KICKS_JLSTZ;
    const kicks = table[`${from}->${to}`];
    for (const [kx, ky] of kicks) {
      // table y is up-positive; grid y grows down -> invert ky
      const nx = current.x + kx;
      const ny = current.y - ky;
      if (!collides(current, nx, ny, to)) {
        current.rot = to;
        current.x = nx;
        current.y = ny;
        return;
      }
    }
  }

  function ghostY() {
    if (!current) return 0;
    let y = current.y;
    while (!collides(current, current.x, y + 1)) y++;
    return y;
  }

  function hardDrop() {
    if (!current) return;
    let dropped = 0;
    while (tryMove(0, 1)) dropped++;
    score += dropped * 2;
    lockPiece();
  }

  function softDrop() {
    if (!current) return;
    if (tryMove(0, 1)) score += 1;
    dropTimer = 0;
  }

  function doHold() {
    if (!current || holdUsed) return;
    holdUsed = true;
    const cur = current.type;
    if (holdType === null) {
      holdType = cur;
      respawn();
    } else {
      const tmp = holdType;
      holdType = cur;
      current = makePiece(tmp);
      if (collides(current, current.x, current.y)) { triggerGameOver(); return; }
    }
  }

  function lockPiece() {
    for (const [cx, cy] of cellsOf(current, current.rot, current.x, current.y)) {
      if (cy < 0) { triggerGameOver(); return; }
      grid[cy][cx] = current.type;
    }
    holdUsed = false;
    clearLines();
    respawn();
  }

  function respawn() {
    current = spawnPiece(nextFromQueue());
    dropTimer = 0;
  }

  function clearLines() {
    let cleared = 0;
    for (let y = TOTAL_ROWS - 1; y >= 0; y--) {
      if (grid[y].every(c => c)) {
        grid.splice(y, 1);
        grid.unshift(new Array(COLS).fill(null));
        cleared++;
        y++; // re-check same row index
      }
    }
    if (cleared > 0) {
      combo++;
      score += LINE_SCORES[cleared] * level + (combo > 0 ? 50 * combo * level : 0);
      lines += cleared;
      const newLevel = Math.floor(lines / 10) + 1;
      if (newLevel !== level) {
        level = newLevel;
        dropInterval = Math.max(80, 1000 * Math.pow(0.85, level - 1));
      }
      if (navigator.vibrate) navigator.vibrate(cleared === 4 ? [60, 40, 60] : 30);
      updateHUD();
    } else {
      combo = -1;
    }
  }

  function triggerGameOver() {
    running = false;
    gameOver = true;
    if (score > best) {
      best = score;
      localStorage.setItem('tetris_best', String(best));
      bestEl.textContent = best;
    }
    showOverlay('GAME OVER', `Score ${score} · Lines ${lines} · Level ${level}\nTap to play again`);
    if (navigator.vibrate) navigator.vibrate([100, 60, 100]);
  }

  function updateHUD() {
    scoreEl.textContent = score;
    linesEl.textContent = lines;
    levelEl.textContent = level;
  }

  // ---------- Game loop ----------
  function startGame() {
    grid = Array.from({ length: TOTAL_ROWS }, () => new Array(COLS).fill(null));
    score = 0; lines = 0; level = 1; combo = -1;
    dropInterval = 1000; dropTimer = 0;
    holdType = null; holdUsed = false;
    bag = [];
    gameOver = false; paused = false;
    running = true;
    updateHUD();
    hideOverlay();
    respawn();
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(now) {
    if (!running) return;
    const dt = now - lastTime;
    lastTime = now;
    if (!paused) {
      dropTimer += dt;
      while (dropTimer >= dropInterval) {
        dropTimer -= dropInterval;
        if (current && !tryMove(0, 1)) lockPiece();
      }
      render();
    }
    requestAnimationFrame(loop);
  }

  // ---------- Rendering ----------
  function resize() {
    const area = document.getElementById('play-area');
    const availW = area.clientWidth - 8;
    const availH = area.clientHeight - 8;
    cellSize = Math.floor(Math.min(availW / COLS, availH / TOTAL_ROWS));
    cellSize = Math.max(cellSize, 8);
    const w = cellSize * COLS;
    const h = cellSize * ROWS;
    const dpr = window.devicePixelRatio || 1;
    boardCanvas.width = w * dpr;
    boardCanvas.height = h * dpr;
    boardCanvas.style.width = w + 'px';
    boardCanvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  function drawCell(x, y, color, ghost) {
    const px = x * cellSize;
    // render hidden rows by offsetting: visible row = gridRow - HIDDEN_ROWS
    const py = (y - HIDDEN_ROWS) * cellSize;
    if (py + cellSize < 0) return;
    if (ghost) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.45;
      ctx.strokeRect(px + 2, py + 2, cellSize - 4, cellSize - 4);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.fillStyle = color;
    ctx.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2);
    // simple bevel highlight
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(px + 1, py + 1, cellSize - 2, Math.max(2, cellSize * 0.15));
  }

  function render() {
    ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
    ctx.fillStyle = '#010409';
    ctx.fillRect(0, 0, COLS * cellSize, ROWS * cellSize);

    // grid lines
    ctx.strokeStyle = 'rgba(48,54,61,0.5)';
    ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * cellSize + 0.5, 0);
      ctx.lineTo(x * cellSize + 0.5, ROWS * cellSize);
      ctx.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * cellSize + 0.5);
      ctx.lineTo(COLS * cellSize, y * cellSize + 0.5);
      ctx.stroke();
    }

    // locked cells
    for (let y = HIDDEN_ROWS; y < TOTAL_ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (grid[y][x]) drawCell(x, y, COLORS[grid[y][x]], false);
      }
    }

    if (current) {
      // ghost
      const gy = ghostY();
      const color = COLORS[current.type];
      for (const [cx, cy] of cellsOf(current, current.rot, current.x, gy)) {
        drawCell(cx, cy, color, true);
      }
      // active piece
      for (const [cx, cy] of cellsOf(current, current.rot, current.x, current.y)) {
        drawCell(cx, cy, color, false);
      }
    }

    // hold piece preview (top-left corner overlay)
    if (holdType !== null) {
      ctx.globalAlpha = holdUsed ? 0.35 : 1;
      ctx.fillStyle = COLORS[holdType];
      ctx.font = `${Math.max(10, cellSize * 0.6)}px system-ui`;
      ctx.textBaseline = 'top';
      ctx.fillText('HOLD', 4, 4);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Overlay ----------
  function showOverlay(title, msg) {
    overlayTitle.textContent = title;
    overlayMsg.textContent = msg;
    overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  overlay.addEventListener('click', () => {
    if (!running) startGame();
  });

  // ---------- Input: buttons ----------
  function bindButton(id, fn) {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', e => { e.preventDefault(); fn(); }, { passive: false });
    el.addEventListener('mousedown', e => { e.preventDefault(); fn(); });
  }

  bindButton('btn-left', () => running && !paused && tryMove(-1, 0));
  bindButton('btn-right', () => running && !paused && tryMove(1, 0));
  bindButton('btn-down', () => running && !paused && softDrop());
  bindButton('btn-rotate', () => running && !paused && tryRotate(1));
  bindButton('btn-drop', () => running && !paused && hardDrop());
  bindButton('btn-hold', () => running && !paused && doHold());

  // ---------- Input: gestures on board ----------
  let touchStart = null;
  let longPressTimer = null;
  let longPressFired = false;
  const SWIPE_THRESHOLD = 24; // px

  boardCanvas.addEventListener('touchstart', e => {
    e.preventDefault();
    if (!running) { startGame(); return; }
    const t = e.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY, time: performance.now() };
    longPressFired = false;
    longPressTimer = setTimeout(() => {
      longPressFired = true;
      doHold();
      if (navigator.vibrate) navigator.vibrate(15);
    }, 450);
  }, { passive: false });

  boardCanvas.addEventListener('touchmove', e => {
    e.preventDefault();
    if (!touchStart || !running || paused) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    clearTimeout(longPressTimer);

    // horizontal swipe: move one cell per threshold crossed
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
      const steps = Math.trunc(dx / SWIPE_THRESHOLD);
      for (let i = 0; i < Math.abs(steps); i++) tryMove(dx > 0 ? 1 : -1, 0);
      touchStart.x = t.clientX;
    } else if (dy > SWIPE_THRESHOLD * 1.5 && Math.abs(dy) > Math.abs(dx)) {
      // fast downward swipe -> hard drop
      hardDrop();
      touchStart = null;
    }
  }, { passive: false });

  boardCanvas.addEventListener('touchend', e => {
    e.preventDefault();
    clearTimeout(longPressTimer);
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    const dist = Math.hypot(dx, dy);
    const dt = performance.now() - touchStart.time;

    if (!longPressFired && dist < SWIPE_THRESHOLD && dt < 300) {
      // tap -> rotate
      tryRotate(1);
    }
    touchStart = null;
  }, { passive: false });

  // ---------- Keyboard (desktop testing) ----------
  document.addEventListener('keydown', e => {
    if (!running) { if (e.key === ' ' || e.key === 'Enter') startGame(); return; }
    if (paused) return;
    switch (e.key) {
      case 'ArrowLeft': tryMove(-1, 0); break;
      case 'ArrowRight': tryMove(1, 0); break;
      case 'ArrowDown': softDrop(); break;
      case 'ArrowUp': tryRotate(1); break;
      case ' ': e.preventDefault(); hardDrop(); break;
      case 'c': case 'C': doHold(); break;
      case 'p': case 'P': togglePause(); break;
    }
  });

  function togglePause() {
    if (!running) return;
    paused = !paused;
    if (paused) {
      showOverlay('PAUSED', 'Tap to resume');
      overlay.onclick = () => { paused = false; hideOverlay(); overlay.onclick = null; lastTime = performance.now(); };
    }
  }

  // auto-pause when tab hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running && !paused) togglePause();
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 100));

  // ---------- Boot ----------
  grid = Array.from({ length: TOTAL_ROWS }, () => new Array(COLS).fill(null));
  resize();
  showOverlay('TETRIS', 'Tap to start');
})();
