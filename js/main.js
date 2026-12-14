// BATTLE CHESS 1988 — Main Game Controller, Input, AI Loop & Bestiary Showcase

import { ChessGame, PIECE_NAMES, PIECE_VALUES, sqName } from './chess.js';
import { chooseAIMove } from './ai.js';
import { audio } from './audio.js';
import { SpriteManager } from './sprites.js';
import { VFXSystem } from './vfx.js';
import { AnimationDirector } from './combat.js';
import { BoardRenderer } from './renderer.js';

const canvas = document.getElementById('boardCanvas');
const sprites = new SpriteManager();
const vfx = new VFXSystem();
const director = new AnimationDirector(vfx);
const renderer = new BoardRenderer(canvas, sprites, vfx);
const game = new ChessGame();

// UI Elements
const brandYear = document.getElementById('brandYear');
const themeSelect = document.getElementById('themeSelect');
const modeSelect = document.getElementById('modeSelect');
const diffSelect = document.getElementById('diffSelect');
const diffGroup = document.getElementById('diffGroup');
const viewBtn = document.getElementById('viewBtn');
const speedBtn = document.getElementById('speedBtn');
const flipBtn = document.getElementById('flipBtn');
const undoBtn = document.getElementById('undoBtn');
const bestiaryBtn = document.getElementById('bestiaryBtn');
const sfxBtn = document.getElementById('sfxBtn');
const musicBtn = document.getElementById('musicBtn');
const newGameBtn = document.getElementById('newGameBtn');

const turnBadge = document.getElementById('turnBadge');
const statusText = document.getElementById('statusText');
const battleTicker = document.getElementById('battleTicker');
const capByWhite = document.getElementById('capByWhite');
const capByBlack = document.getElementById('capByBlack');
const materialScore = document.getElementById('materialScore');
const moveLog = document.getElementById('moveLog');
const copyPgnBtn = document.getElementById('copyPgnBtn');

const titleOverlay = document.getElementById('titleOverlay');
const titleBannerImg = document.getElementById('titleBannerImg');
const titleThemeSwitch = document.getElementById('titleThemeSwitch');
const titleKicker = document.getElementById('titleKicker');
const titleDesc = document.getElementById('titleDesc');
const promoModal = document.getElementById('promoModal');
const promoChoices = document.getElementById('promoChoices');
const gameOverBanner = document.getElementById('gameOverBanner');
const gameOverTitle = document.getElementById('gameOverTitle');
const gameOverSub = document.getElementById('gameOverSub');
const rematchBtn = document.getElementById('rematchBtn');
const dismissOverBtn = document.getElementById('dismissOverBtn');

// Bestiary Modal Elements
const bestiaryModal = document.getElementById('bestiaryModal');
const closeBestiaryBtn = document.getElementById('closeBestiaryBtn');
const bestiaryGrid = document.getElementById('bestiaryGrid');
const bestiaryAnimTabs = document.getElementById('bestiaryAnimTabs');
const bestiaryThemeTabs = document.getElementById('bestiaryThemeTabs');
const duelCanvas = document.getElementById('duelCanvas');
const duelAtkSelect = document.getElementById('duelAtkSelect');
const duelDefSelect = document.getElementById('duelDefSelect');
const playDuelBtn = document.getElementById('playDuelBtn');

const THEME_ROLES = {
  medieval: {
    p: 'Foot Soldier',
    r: 'Living Stone Golem',
    n: 'Mounted Jouster',
    b: 'Warrior Cleric',
    q: 'Arcane Sorceress',
    k: 'Royal Monarch',
  },
  futuristic: {
    p: 'Cyber Trooper',
    r: 'Heavy Assault Mech',
    n: 'Hover-Bike Lancer',
    b: 'Techno-Psion',
    q: 'AI Valkyrie Empress',
    k: 'Exo-Commander',
  },
};

function applyTheme(theme) {
  sprites.setTheme(theme);
  const isFut = theme === 'futuristic';
  document.body.classList.toggle('theme-futuristic', isFut);
  themeSelect.value = theme;
  brandYear.textContent = isFut ? '2188' : '1988';

  // Update Title Screen art & copy
  titleBannerImg.src = isFut
    ? './assets/sprites/futuristic_title_banner.png'
    : './assets/sprites/title_banner.png';
  titleKicker.textContent = isFut
    ? 'CYBER-MECHA 2188 EDITION • ANIMATED SCI-FI CHESS'
    : 'INTERPLAY 1988 TRIBUTE • ONLINE EDITION';
  titleDesc.textContent = isFut
    ? 'Command futuristic cyber-armies across a starship bridge. Watch Defense Turret Mechs transform, AI Valkyrie Queens fire quantum beams, and Hover-Bike Lancers clash with plasma blades.'
    : 'Command animated medieval armies in 16-bit VGA combat. Watch Stone Rook Golems smash foes, Sorceress Queens unleash arcane lightning, and Mounted Knights joust for the crown.';

  for (const btn of titleThemeSwitch.querySelectorAll('button[data-theme]')) {
    btn.classList.toggle('btn-active', btn.dataset.theme === theme);
  }
  for (const btn of bestiaryThemeTabs.querySelectorAll('button[data-theme]')) {
    btn.classList.toggle('btn-active', btn.dataset.theme === theme);
  }

  // Update Bestiary role subtitles & duel labels if built
  const roles = THEME_ROLES[theme];
  for (const card of bestiary.cards) {
    card.subEl.textContent = roles[card.type];
  }
  const rookOptW = duelAtkSelect.querySelector('option[value="w_r"]');
  if (rookOptW) rookOptW.textContent = isFut ? 'White Rook (Assault Mech)' : 'White Rook (Golem)';
  const queenOptW = duelAtkSelect.querySelector('option[value="w_q"]');
  if (queenOptW) queenOptW.textContent = isFut ? 'White Queen (AI Valkyrie)' : 'White Queen';
  const knightOptW = duelAtkSelect.querySelector('option[value="w_n"]');
  if (knightOptW) knightOptW.textContent = isFut ? 'White Knight (Hover-Bike)' : 'White Knight';

  syncUI();
}

// State
const uiState = {
  mode: 'ai', // 'ai' (Human White vs AI Black), 'local', 'demo' (AI vs AI)
  difficulty: 'knight',
  selected: null,
  legalMoves: [],
  hoverSq: null,
  lastMove: null,
  dragging: null,
  pendingPromoMoves: null,
  aiThinking: false,
  gameOver: false,
  aiTimer: null,
};

// Bestiary Preview State
const bestiary = {
  open: false,
  anim: 'idle',
  cards: [],
  duel: null,
  duelVfx: new VFXSystem(),
};

function setTicker(msg) {
  battleTicker.textContent = msg;
}

function isHumanTurn() {
  if (uiState.gameOver || director.isBusy() || uiState.pendingPromoMoves) return false;
  if (uiState.mode === 'demo') return false;
  if (uiState.mode === 'ai') return game.turn === 'w';
  return true;
}

function clearSelection() {
  uiState.selected = null;
  uiState.legalMoves = [];
  uiState.dragging = null;
}

function resetGame(mode = uiState.mode) {
  if (uiState.aiTimer) {
    clearTimeout(uiState.aiTimer);
    uiState.aiTimer = null;
  }
  director.cancel();
  vfx.clear();
  game.reset();

  uiState.mode = mode;
  modeSelect.value = mode;
  diffGroup.style.display = mode === 'local' ? 'none' : 'inline-flex';
  clearSelection();
  uiState.lastMove = null;
  uiState.pendingPromoMoves = null;
  uiState.aiThinking = false;
  uiState.gameOver = false;

  promoModal.classList.add('hidden');
  gameOverBanner.classList.add('hidden');

  setTicker(
    mode === 'demo'
      ? 'Attract Mode: Watching Royal White vs Dark Black armies clash!'
      : 'Battle commences! Select a White warrior to march.'
  );
  syncUI();
  maybeTriggerAI();
}

function executeAnimatedMove(move) {
  clearSelection();

  // Attach actual rook piece ID if castling so the board hides the real rook during animation
  if (move.castle) {
    const rook = game.board[move.rookFrom.r][move.rookFrom.c];
    if (rook) move = { ...move, rookId: rook.id };
  }

  const attackerName = `${move.piece.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[move.piece.type]}`;
  if (move.captured) {
    const defName = `${move.captured.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[move.captured.type]}`;
    setTicker(`⚔ BATTLE! ${attackerName} attacks ${defName} on ${sqName(move.to.r, move.to.c)}!`);
  } else if (move.castle) {
    setTicker(`🏰 ${move.piece.color === 'w' ? 'White' : 'Black'} castles ${move.castle === 'K' ? 'kingside' : 'queenside'}!`);
  } else {
    setTicker(`${attackerName} marches to ${sqName(move.to.r, move.to.c)}.`);
  }

  director.startMove(move, {
    getSquareCenter: (r, c) => renderer.getSquareCenter(r, c),
    onComplete: () => {
      game.makeMove(move);
      uiState.lastMove = move;
      const status = game.getStatus();

      if (status.state === 'check') {
        audio.check();
        const k = game.findKing(game.turn);
        if (k) {
          const pt = renderer.getSquareCenter(k.r, k.c);
          vfx.spawnCallout(pt.x, pt.y - 54, 'CHECK!', '#ff4c5b');
        }
        setTicker(`⚠ ${status.message}`);
      } else if (status.state === 'checkmate') {
        uiState.gameOver = true;
        audio.victory();
        gameOverTitle.textContent = 'CHECKMATE!';
        gameOverSub.textContent = status.message;
        gameOverBanner.classList.remove('hidden');
        setTicker(`👑 ${status.message}`);
      } else if (status.state !== 'playing') {
        uiState.gameOver = true;
        gameOverTitle.textContent = 'DRAW!';
        gameOverSub.textContent = status.message;
        gameOverBanner.classList.remove('hidden');
        setTicker(status.message);
      }

      syncUI();
      maybeTriggerAI();
    },
  });
}

function maybeTriggerAI() {
  if (uiState.gameOver || director.isBusy() || uiState.pendingPromoMoves) return;
  const shouldAI =
    uiState.mode === 'demo' ||
    (uiState.mode === 'ai' && game.turn === 'b');
  if (!shouldAI) return;

  uiState.aiThinking = true;
  syncUI();

  uiState.aiTimer = setTimeout(() => {
    uiState.aiTimer = null;
    if (uiState.gameOver || director.isBusy()) return;
    const move = chooseAIMove(game, uiState.difficulty);
    uiState.aiThinking = false;
    if (move) {
      executeAnimatedMove(move);
    } else {
      syncUI();
    }
  }, uiState.mode === 'demo' ? 420 : 280);
}

function showPromotionModal(promoMoves) {
  uiState.pendingPromoMoves = promoMoves;
  promoChoices.innerHTML = '';
  const color = promoMoves[0].piece.color;

  for (const m of promoMoves) {
    const btn = document.createElement('button');
    btn.className = 'btn promo-btn';
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const cctx = c.getContext('2d');
    sprites.drawPiece(cctx, color, m.promotion, 'victory', 0.2, 32, 56, 62);
    const lbl = document.createElement('span');
    lbl.textContent = PIECE_NAMES[m.promotion];
    btn.appendChild(c);
    btn.appendChild(lbl);
    btn.addEventListener('click', () => {
      promoModal.classList.add('hidden');
      uiState.pendingPromoMoves = null;
      executeAnimatedMove(m);
    });
    promoChoices.appendChild(btn);
  }
  promoModal.classList.remove('hidden');
}

function tryMoveTo(r, c) {
  const matching = uiState.legalMoves.filter(m => m.to.r === r && m.to.c === c);
  if (matching.length === 0) return false;
  if (matching.length > 1 && matching[0].promotion) {
    showPromotionModal(matching);
  } else {
    executeAnimatedMove(matching[0]);
  }
  return true;
}

// ---------------------------------------------------------------------------
// Canvas Pointer Handling (Click-to-Move AND Smooth Drag-and-Drop!)
// ---------------------------------------------------------------------------
function getCanvasCoords(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
    y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener('pointerdown', (ev) => {
  audio.unlock();
  if (!isHumanTurn()) return;
  const pt = getCanvasCoords(ev);
  const sq = renderer.screenToSquare(pt.x, pt.y);
  if (!sq) {
    clearSelection();
    return;
  }

  // If clicking a legal destination of already-selected piece, move immediately!
  if (uiState.selected && tryMoveTo(sq.r, sq.c)) {
    return;
  }

  const piece = game.board[sq.r][sq.c];
  if (piece && piece.color === game.turn) {
    audio.select();
    uiState.selected = sq;
    uiState.legalMoves = game.getLegalMovesFrom(sq.r, sq.c);
    uiState.dragging = {
      from: sq,
      piece,
      x: pt.x,
      y: pt.y,
      startX: pt.x,
      startY: pt.y,
      moved: false,
    };
    canvas.setPointerCapture(ev.pointerId);
  } else {
    clearSelection();
  }
});

canvas.addEventListener('pointermove', (ev) => {
  const pt = getCanvasCoords(ev);
  uiState.hoverSq = renderer.screenToSquare(pt.x, pt.y);
  if (uiState.dragging) {
    uiState.dragging.x = pt.x;
    uiState.dragging.y = pt.y;
    if (Math.hypot(pt.x - uiState.dragging.startX, pt.y - uiState.dragging.startY) > 6) {
      uiState.dragging.moved = true;
    }
  }
});

canvas.addEventListener('pointerup', (ev) => {
  if (!uiState.dragging) return;
  const pt = getCanvasCoords(ev);
  const drag = uiState.dragging;
  uiState.dragging = null;

  if (drag.moved) {
    const sq = renderer.screenToSquare(pt.x, pt.y);
    if (sq && (sq.r !== drag.from.r || sq.c !== drag.from.c)) {
      tryMoveTo(sq.r, sq.c);
    }
  }
});

canvas.addEventListener('pointerleave', () => {
  uiState.hoverSq = null;
});

// ---------------------------------------------------------------------------
// Sync Sidebar UI (Status, Captured Graveyard, Battle Chronicle)
// ---------------------------------------------------------------------------
function renderCapturedIcons(container, list) {
  container.innerHTML = '';
  const sorted = [...list].sort((a, b) => PIECE_VALUES[b.type] - PIECE_VALUES[a.type]);
  for (const p of sorted) {
    const mini = document.createElement('canvas');
    mini.width = 32;
    mini.height = 32;
    mini.className = 'cap-mini';
    mini.title = `${p.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[p.type]}`;
    const mctx = mini.getContext('2d');
    sprites.drawPiece(mctx, p.color, p.type, 'idle', 0, 16, 29, 32);
    container.appendChild(mini);
  }
}

function syncUI() {
  const status = game.getStatus();
  turnBadge.textContent = game.turn === 'w' ? 'WHITE' : 'BLACK';
  turnBadge.className = `turn-badge ${game.turn === 'w' ? 'white' : 'black'}`;

  if (uiState.aiThinking) {
    statusText.textContent = `${game.turn === 'w' ? 'White' : 'Black'} AI plotting...`;
    statusText.className = 'status-text';
  } else {
    statusText.textContent = status.message;
    statusText.className = status.state === 'check' || status.state === 'checkmate'
      ? 'status-text check'
      : 'status-text';
  }

  // Material balance
  let wMat = 0, bMat = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = game.board[r][c];
      if (!p || p.type === 'k') continue;
      if (p.color === 'w') wMat += PIECE_VALUES[p.type];
      else bMat += PIECE_VALUES[p.type];
    }
  }
  const diff = Math.round((wMat - bMat) / 100);
  if (diff > 0) materialScore.textContent = `WHITE +${diff}`;
  else if (diff < 0) materialScore.textContent = `BLACK +${Math.abs(diff)}`;
  else materialScore.textContent = 'EVEN';

  if (sprites.ready) {
    renderCapturedIcons(capByWhite, game.captured.w);
    renderCapturedIcons(capByBlack, game.captured.b);
  }

  // Move log
  moveLog.innerHTML = '';
  for (let i = 0; i < game.history.length; i += 2) {
    const row = document.createElement('div');
    row.className = 'move-row';
    const wSnap = game.history[i];
    const bSnap = game.history[i + 1];
    row.innerHTML = `
      <span class="move-num">${Math.floor(i / 2) + 1}.</span>
      <span class="move-w ${wSnap.capturedPiece ? 'move-capture' : ''}">${wSnap.san}</span>
      <span class="move-b ${bSnap?.capturedPiece ? 'move-capture' : ''}">${bSnap ? bSnap.san : ''}</span>
    `;
    moveLog.appendChild(row);
  }
  moveLog.scrollTop = moveLog.scrollHeight;

  undoBtn.disabled = game.history.length === 0 || director.isBusy() || uiState.mode === 'demo';
}

// ---------------------------------------------------------------------------
// Bestiary Showcase & Live Duel Preview
// ---------------------------------------------------------------------------
function buildBestiaryCards() {
  bestiaryGrid.innerHTML = '';
  bestiary.cards = [];
  const pieces = ['p', 'r', 'n', 'b', 'q', 'k'];
  const roles = THEME_ROLES[sprites.getTheme()];

  for (const color of ['w', 'b']) {
    for (const type of pieces) {
      const card = document.createElement('div');
      card.className = `bestiary-card ${color === 'w' ? 'white-card' : 'black-card'}`;
      const c = document.createElement('canvas');
      c.width = 84;
      c.height = 84;
      const name = document.createElement('div');
      name.className = 'card-name';
      name.textContent = `${color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[type]}`;
      const sub = document.createElement('div');
      sub.className = 'card-sub';
      sub.textContent = roles[type];
      card.appendChild(c);
      card.appendChild(name);
      card.appendChild(sub);
      bestiaryGrid.appendChild(card);
      bestiary.cards.push({ canvas: c, ctx: c.getContext('2d'), color, type, subEl: sub });
    }
  }
}

function startBestiaryDuel() {
  audio.unlock();
  const [ac, at] = duelAtkSelect.value.split('_');
  const [dc, dt] = duelDefSelect.value.split('_');
  bestiary.duelVfx.clear();
  bestiary.duel = {
    atk: { color: ac, type: at, x: 110, anim: 'walk', t: 0, flipX: false, loop: true },
    def: { color: dc, type: dt, x: 390, anim: 'idle', t: 0, flipX: true, loop: true, alpha: 1, flash: false },
    phase: 'approach',
    elapsed: 0,
    hitDone: false,
  };
}

function updateAndRenderBestiary(dt, globalTime) {
  if (!bestiary.open || !sprites.ready) return;

  // Render all 12 animated showcase cards
  for (const card of bestiary.cards) {
    const ctx = card.ctx;
    ctx.clearRect(0, 0, 84, 84);
    // Subtle stone floor ellipse
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(42, 74, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    sprites.drawPiece(ctx, card.color, card.type, bestiary.anim, globalTime, 42, 74, 78, {
      flipX: card.color === 'b',
      loop: true,
    });
  }

  // Render Mini Duel Arena Canvas
  const dctx = duelCanvas.getContext('2d');
  const W = duelCanvas.width, H = duelCanvas.height;
  const isFut = sprites.getTheme() === 'futuristic';
  dctx.fillStyle = isFut ? '#081022' : '#181326';
  dctx.fillRect(0, 0, W, H);
  // Checkered stone or titanium floor strip
  for (let i = 0; i < 10; i++) {
    dctx.fillStyle = isFut
      ? (i % 2 === 0 ? '#9ab4cf' : '#182848')
      : (i % 2 === 0 ? '#c8bca6' : '#404c66');
    dctx.fillRect(i * 52, 102, 52, 46);
  }
  dctx.fillStyle = isFut ? '#32d4ff' : '#c99b38';
  dctx.fillRect(0, 100, W, 3);

  sprites.drawTorch(dctx, globalTime, 34, 48, 1.1);
  sprites.drawTorch(dctx, globalTime + 0.5, W - 34, 48, 1.1);

  if (!bestiary.duel) {
    const [ac, at] = duelAtkSelect.value.split('_');
    const [dc, dt] = duelDefSelect.value.split('_');
    sprites.drawPiece(dctx, ac, at, 'idle', globalTime, 180, 128, 96, { flipX: false });
    sprites.drawPiece(dctx, dc, dt, 'idle', globalTime, 340, 128, 96, { flipX: true });
    return;
  }

  const d = bestiary.duel;
  d.elapsed += dt;
  d.atk.t += dt;
  d.def.t += dt;
  bestiary.duelVfx.update(dt);

  const stopX = d.atk.type === 'q' ? 235 : 292;
  if (d.phase === 'approach') {
    const p = Math.min(1, d.elapsed / 0.65);
    d.atk.x = 110 + (stopX - 110) * p;
    if (p >= 1) {
      d.phase = 'strike';
      d.elapsed = 0;
      d.atk.anim = 'attack';
      d.atk.t = 0;
      d.atk.loop = false;
    }
  } else if (d.phase === 'strike') {
    if (!d.hitDone && d.elapsed >= 0.30) {
      d.hitDone = true;
      audio.attack(d.atk.type);
      d.def.flash = true;
      if (d.atk.type === 'q') {
        const col = d.atk.color === 'w' ? '#58e8ff' : '#ff3d5a';
        bestiary.duelVfx.spawnLightning(d.atk.x + 20, 88, d.def.x, 90, col, 0.3);
      } else if (d.atk.type === 'r') {
        bestiary.duelVfx.spawnRubble(d.def.x, 126, d.def.color === 'b');
      }
      bestiary.duelVfx.spawnSparks(d.def.x, 92, 18);
      bestiary.duelVfx.spawnCallout(d.def.x, 52, 'SMASH!', '#ffe566');
    }
    if (d.elapsed >= 0.48) d.def.flash = false;
    if (d.elapsed >= 0.68) {
      d.phase = 'death';
      d.elapsed = 0;
      d.def.anim = 'death';
      d.def.t = 0;
      d.def.loop = false;
      d.atk.anim = 'victory';
      d.atk.t = 0;
      d.atk.loop = true;
      audio.death(d.def.type);
    }
  } else if (d.phase === 'death') {
    if (d.elapsed >= 1.3) {
      bestiary.duel = null;
    }
  }

  sprites.drawPiece(dctx, d.def.color, d.def.type, d.def.anim, d.def.t, d.def.x, 128, 96, {
    flipX: d.def.flipX,
    loop: d.def.loop,
    flashWhite: d.def.flash,
    alpha: d.def.alpha,
  });
  sprites.drawPiece(dctx, d.atk.color, d.atk.type, d.atk.anim, d.atk.t, d.atk.x, 128, 96, {
    flipX: d.atk.flipX,
    loop: d.atk.loop,
  });
  bestiary.duelVfx.render(dctx);
}

// ---------------------------------------------------------------------------
// Toolbar & Modal Event Wiring
// ---------------------------------------------------------------------------
themeSelect.addEventListener('change', () => applyTheme(themeSelect.value));
titleThemeSwitch.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-theme]');
  if (btn) applyTheme(btn.dataset.theme);
});
bestiaryThemeTabs.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-theme]');
  if (btn) applyTheme(btn.dataset.theme);
});

modeSelect.addEventListener('change', () => resetGame(modeSelect.value));
diffSelect.addEventListener('change', () => { uiState.difficulty = diffSelect.value; });

viewBtn.addEventListener('click', () => {
  renderer.mode3D = !renderer.mode3D;
  viewBtn.textContent = renderer.mode3D ? '3D View' : '2D Classic';
});

speedBtn.addEventListener('click', () => {
  director.speedMultiplier = director.speedMultiplier > 1.5 ? 1.0 : 2.2;
  speedBtn.textContent = director.speedMultiplier > 1.5 ? '2x Brisk' : '1x Speed';
});

flipBtn.addEventListener('click', () => {
  renderer.flipped = !renderer.flipped;
});

undoBtn.addEventListener('click', () => {
  if (director.isBusy() || game.history.length === 0) return;
  if (uiState.aiTimer) {
    clearTimeout(uiState.aiTimer);
    uiState.aiTimer = null;
  }
  uiState.aiThinking = false;
  uiState.gameOver = false;
  gameOverBanner.classList.add('hidden');
  clearSelection();

  game.undoMove();
  // In 1P vs AI mode, undo both Black's reply and White's move so it's White's turn again
  if (uiState.mode === 'ai' && game.turn === 'b' && game.history.length > 0) {
    game.undoMove();
  }
  uiState.lastMove = game.history.length ? game.history[game.history.length - 1].move : null;
  setTicker('Move undone. Choose your strategy wisely!');
  syncUI();
});

sfxBtn.addEventListener('click', () => {
  audio.sfxEnabled = !audio.sfxEnabled;
  sfxBtn.textContent = audio.sfxEnabled ? 'SFX: ON' : 'SFX: OFF';
  sfxBtn.classList.toggle('btn-active', audio.sfxEnabled);
  if (audio.sfxEnabled) audio.select();
});

musicBtn.addEventListener('click', () => {
  const next = !audio.musicEnabled;
  audio.setMusic(next);
  musicBtn.textContent = next ? 'Music: ON' : 'Music: OFF';
  musicBtn.classList.toggle('btn-active', next);
});

newGameBtn.addEventListener('click', () => resetGame(uiState.mode));
rematchBtn.addEventListener('click', () => resetGame(uiState.mode));
dismissOverBtn.addEventListener('click', () => gameOverBanner.classList.add('hidden'));

copyPgnBtn.addEventListener('click', async () => {
  const pgn = game.toPGN() || '(no moves yet)';
  try {
    await navigator.clipboard.writeText(pgn);
    copyPgnBtn.textContent = 'Copied!';
    setTimeout(() => { copyPgnBtn.textContent = 'Copy PGN'; }, 1200);
  } catch {
    setTicker(`PGN: ${pgn}`);
  }
});

// Title screen buttons
document.getElementById('startAIBtn').addEventListener('click', () => {
  audio.unlock();
  titleOverlay.classList.add('hidden');
  resetGame('ai');
});
document.getElementById('startLocalBtn').addEventListener('click', () => {
  audio.unlock();
  titleOverlay.classList.add('hidden');
  resetGame('local');
});
document.getElementById('startDemoBtn').addEventListener('click', () => {
  audio.unlock();
  titleOverlay.classList.add('hidden');
  resetGame('demo');
});

function openBestiary() {
  audio.unlock();
  bestiary.open = true;
  bestiaryModal.classList.remove('hidden');
  if (bestiary.cards.length === 0) buildBestiaryCards();
}
bestiaryBtn.addEventListener('click', openBestiary);
document.getElementById('openBestiaryFromTitle').addEventListener('click', () => {
  titleOverlay.classList.add('hidden');
  openBestiary();
});
closeBestiaryBtn.addEventListener('click', () => {
  bestiary.open = false;
  bestiary.duel = null;
  bestiaryModal.classList.add('hidden');
});

bestiaryAnimTabs.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-anim]');
  if (!btn) return;
  bestiary.anim = btn.dataset.anim;
  for (const b of bestiaryAnimTabs.querySelectorAll('button')) {
    b.classList.toggle('btn-active', b === btn);
  }
});
playDuelBtn.addEventListener('click', startBestiaryDuel);

// ---------------------------------------------------------------------------
// Main 60 FPS Animation Loop
// ---------------------------------------------------------------------------
let lastTs = performance.now();
let totalTime = 0;

function tick(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  totalTime += dt;

  director.update(dt);
  vfx.update(dt);

  if (sprites.ready) {
    renderer.render(dt, {
      game,
      director,
      selected: uiState.selected,
      legalMoves: uiState.legalMoves,
      hoverSq: uiState.hoverSq,
      lastMove: uiState.lastMove,
      dragging: uiState.dragging,
    });
    updateAndRenderBestiary(dt, totalTime);
  }

  requestAnimationFrame(tick);
}

// Boot
sprites.load().then(() => {
  syncUI();
  requestAnimationFrame(tick);
}).catch(err => {
  console.error(err);
  setTicker('Failed to load animated sprites: ' + err.message);
});
