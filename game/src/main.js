// WRECKYARD bootstrap: wire the canvas, the toolbar, the top bar and the
// game loop together. In shot mode (?shot=name) it stages one deterministic
// scene, renders a single frame and stops, so a screenshot is stable.
import { GRAVITY_MODES, STEP, TOOL_DEFS, VIEW } from './config.js';
import { backToSandbox, clearPlayerShapes, createGame, resetGame, showMessage, startChallenge, stepGame } from './world.js';
import { createTools, previewFor, setTool, undoLast } from './tools.js';
import { bindInput } from './input.js';
import { drawWorld } from './render.js';
import { ensureAudio, playClick, playCreak, playThud, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const game = createGame();
const tools = createTools(game);
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

const scoreEl = document.getElementById('score');
const partsEl = document.getElementById('parts');
const messageEl = document.getElementById('message');
const challengeEl = document.getElementById('challenge');
const titleEl = document.getElementById('titlecard');
const pauseBtn = document.getElementById('pause');
const muteBtn = document.getElementById('mute');

function refreshHud() {
  scoreEl.textContent = `Score ${game.score} · Broken ${game.broken}`;
  partsEl.textContent = `${game.shapes.length} parts`;
  if (game.message && game.time < game.messageUntil) {
    messageEl.textContent = game.message;
    messageEl.hidden = false;
  } else {
    messageEl.hidden = true;
  }
  if (game.challenge) {
    challengeEl.textContent = `${game.challenge.title} — ${game.challenge.goal}`;
    challengeEl.hidden = false;
  } else {
    challengeEl.hidden = true;
  }
  pauseBtn.textContent = game.paused ? '▶ Play' : '⏸ Pause';
}

function markTool(id) {
  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.classList.toggle('active', btn.dataset.tool === id);
  }
}

function wireToolbar() {
  const bar = document.getElementById('toolbar');
  for (const def of TOOL_DEFS) {
    const btn = document.createElement('button');
    btn.dataset.tool = def.id;
    btn.title = `${def.label} — ${def.hint}`;
    btn.innerHTML = `<b>${def.key}</b> ${def.label}`;
    btn.addEventListener('click', () => {
      ensureAudio();
      setTool(tools, def.id);
      markTool(def.id);
    });
    bar.appendChild(btn);
  }
  markTool('grab');
}

function wireTopBar() {
  document.getElementById('mode-sandbox').addEventListener('click', () => {
    ensureAudio();
    backToSandbox(game);
    playClick();
  });
  for (const id of ['bridge', 'topple', 'shelter']) {
    document.getElementById(`mode-${id}`).addEventListener('click', () => {
      ensureAudio();
      startChallenge(game, id);
      playClick();
    });
  }
  const gravitySel = document.getElementById('gravity');
  gravitySel.addEventListener('change', () => {
    const mode = GRAVITY_MODES.find((m) => m.id === gravitySel.value);
    game.world.gravityFactor = mode ? mode.factor : 1;
    showMessage(game, `Gravity: ${mode ? mode.label : 'Earth'}`, 2);
  });
  pauseBtn.addEventListener('click', () => {
    game.paused = !game.paused;
    refreshHud();
  });
  document.getElementById('undo').addEventListener('click', () => undoLast(tools));
  document.getElementById('clear').addEventListener('click', () => {
    clearPlayerShapes(game);
    showMessage(game, 'Yard cleared.', 2);
  });
  document.getElementById('reset').addEventListener('click', () => {
    resetGame(game, seed);
    showMessage(game, 'Fresh yard.', 2);
  });
  muteBtn.addEventListener('click', () => {
    game.muted = !game.muted;
    setMuted(game.muted);
    muteBtn.textContent = game.muted ? '🔇 Muted' : '🔊 Sound';
  });
}

bindInput(canvas, tools, game, {
  onTool: (id) => markTool(id),
  onPause: () => {
    game.paused = !game.paused;
    refreshHud();
  },
  onGravity: () => {
    const sel = document.getElementById('gravity');
    sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length;
    sel.dispatchEvent(new Event('change'));
  },
  onReset: () => {
    resetGame(game, seed);
    showMessage(game, 'Fresh yard.', 2);
  },
  onMute: () => {
    game.muted = !game.muted;
    setMuted(game.muted);
    muteBtn.textContent = game.muted ? '🔇 Muted' : '🔊 Sound';
  },
  onClear: () => {
    clearPlayerShapes(game);
    showMessage(game, 'Yard cleared.', 2);
  },
});

canvas.addEventListener('pointerdown', () => ensureAudio(), { once: true });

// Sound follows the physics: hard landings thud, fresh breaks creak.
const origStep = stepGame;
let lastBroken = 0;
let lastImpacts = 0;
function stepWithSound(dt) {
  origStep(game, dt);
  if (game.broken > lastBroken) {
    playCreak();
    lastBroken = game.broken;
  }
  const hard = game.world.impacts.filter((h) => h.force > 8).length;
  if (hard > lastImpacts) playThud(8);
  lastImpacts = hard;
}

if (shotName) {
  wireToolbar();
  wireTopBar();
  resetGame(game, seed);
  const shot = stageShot(shotName, game, seed);
  if (shot.title) {
    titleEl.textContent = shot.title;
    titleEl.hidden = false;
    const cap = document.getElementById('caption');
    cap.textContent = shot.caption;
    cap.hidden = false;
  } else if (shot.caption) {
    messageEl.textContent = shot.caption;
    messageEl.hidden = false;
    game.message = shot.caption;
    game.messageUntil = Infinity;
  }
  refreshHud();
  drawWorld(ctx, game, null);
  window.__shotReady = true;
} else {
  wireToolbar();
  wireTopBar();
  resetGame(game, seed);
  showMessage(game, 'Build something, then break it. Pick a tool below.', 5);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      stepWithSound(STEP);
      acc -= STEP;
    }
    refreshHud();
    drawWorld(ctx, game, previewFor(tools));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.__game = game;
window.__tools = tools;
