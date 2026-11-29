// World state: the bodies, the dust and sparks, the score, the gravity
// and wind, and the three challenges. Physics lives in physics.js;
// this file decides what the game means.
import { BOMB_FORCE, BOMB_RADIUS, GROUND_Y, SCORE_PER_BREAK, SCORE_PER_FALLEN, VIEW } from './config.js';
import { createWorld, explode, makeGround, removeShape, stepWorld } from './physics.js';
import { makeBall, makeBeam, makeBox, makeBridge, makeCar, makeTower } from './shapes.js';

export const MODE_SANDBOX = 'sandbox';
export const MODE_BRIDGE = 'bridge';
export const MODE_TOPPLE = 'topple';
export const MODE_SHELTER = 'shelter';

export function createGame() {
  return {
    world: createWorld(),
    shapes: [],
    particles: [],
    rings: [],
    score: 0,
    broken: 0,
    mode: MODE_SANDBOX,
    challenge: null,
    paused: false,
    muted: false,
    shake: 0,
    time: 0,
    message: '',
    messageUntil: 0,
    ballsLeft: 0,
    boulder: null,
    egg: null,
    anvilTimer: 0,
    seed: 1,
  };
}

export function trackShape(game, shape) {
  game.shapes.push(shape);
  return shape;
}

export function untrackShape(game, shapeId) {
  game.shapes = game.shapes.filter((s) => s.id !== shapeId);
}

export function addParticles(game, x, y, count, colors, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3,
      life: life * (0.5 + Math.random() * 0.5), age: 0,
      size: size * (0.6 + Math.random() * 0.8),
      color: colors[Math.floor(Math.random() * colors.length)],
      spin: (Math.random() - 0.5) * 0.4,
      rot: Math.random() * Math.PI,
    });
  }
}

export function showMessage(game, text, seconds = 3) {
  game.message = text;
  game.messageUntil = game.time + seconds;
}

function onStickBreak(game, stick, strain) {
  if (stick.broken) return;
  stick.broken = true;
  game.broken += 1;
  game.score += SCORE_PER_BREAK;
  const mx = (stick.a.x + stick.b.x) / 2;
  const my = (stick.a.y + stick.b.y) / 2;
  const colors = stick.material === 'glass'
    ? ['#a8d4f0', '#d8ecfa', '#ffffff']
    : stick.material === 'steel'
      ? ['#ffd34d', '#ffffff', '#8a97a3']
      : ['#b07a3f', '#8a5f2c', '#cf9a58'];
  addParticles(game, mx, my, stick.material === 'glass' ? 14 : 8, colors, 3.2, 0.7, 3);
  game.shake = Math.min(game.shake + strain * 2, 7);
}

export function stepGame(game, dt) {
  if (game.paused) return;
  const world = game.world;
  stepWorld(world, (stick, strain) => onStickBreak(game, stick, strain));
  for (const hit of world.impacts) {
    if (hit.force > 6) {
      game.rings.push({ x: hit.x, y: hit.y, r: 4, max: 26 + hit.force * 2, age: 0 });
      game.shake = Math.min(game.shake + hit.force * 0.25, 6);
      addParticles(game, hit.x, hit.y - 4, Math.min(6, Math.floor(hit.force)), ['#c9b18c', '#a98f68'], 1.6, 0.5, 2.5);
    }
  }
  for (const p of game.particles) {
    p.age += dt;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.12;
    p.rot += p.spin;
  }
  game.particles = game.particles.filter((p) => p.age < p.life);
  for (const r of game.rings) {
    r.age += dt * 3;
    r.r += 2.2;
  }
  game.rings = game.rings.filter((r) => r.r < r.max);
  game.shake *= 0.88;
  game.time += dt;
  updateChallenge(game);
}

function updateChallenge(game) {
  const c = game.challenge;
  if (!c) return;
  if (c.id === 'bridge' && game.boulder) {
    const b = game.boulder.points[0];
    if (b.x > 820 && b.y > GROUND_Y - 60) {
      const left = game.shapes.filter((s) => s.kind === 'beam' && s.sticks.some((st) => !st.broken)).length;
      c.won = true;
      c.stars = left >= 5 ? 3 : left >= 2 ? 2 : 1;
      showMessage(game, `Bridge crossed! ${c.stars} star${c.stars > 1 ? 's' : ''} — the boulder made it over.`, 5);
      game.score += c.stars * 100;
      game.challenge = null;
    }
    if (b.y > GROUND_Y + 120 || b.x < 0) {
      showMessage(game, 'The boulder fell in the pit. Build a stronger bridge and try again.', 4);
      game.challenge = null;
    }
  }
  if (c.id === 'topple') {
    const tower = game.shapes.filter((s) => s.kind === 'box' && s.topple);
    const down = tower.filter((s) => {
      const ys = s.points.map((p) => p.y);
      return Math.min(...ys) > GROUND_Y - 120 || Math.max(...s.points.map((p) => p.x)) < 300 || Math.min(...s.points.map((p) => p.x)) > 620;
    }).length;
    if (tower.length > 0 && down >= Math.ceil(tower.length * 0.8)) {
      c.won = true;
      c.stars = game.ballsLeft === 3 ? 3 : game.ballsLeft === 2 ? 2 : 1;
      showMessage(game, `Tower toppled! ${c.stars} star${c.stars > 1 ? 's' : ''} — ${down} of ${tower.length} blocks down.`, 5);
      game.score += c.stars * 100;
      game.challenge = null;
    }
  }
  if (c.id === 'shelter' && game.egg) {
    game.anvilTimer -= 1 / 60;
    if (game.anvilTimer <= 0 && !c.anvilDropped) {
      c.anvilDropped = true;
      const anvil = makeBox(game.world, 640, 90, 90, 46, 'steel');
      anvil.kind = 'anvil';
      trackShape(game, anvil);
      showMessage(game, 'The anvil is falling!', 2);
    }
    if (c.anvilDropped) {
      const egg = game.egg.points[0];
      const anvil = game.shapes.find((s) => s.kind === 'anvil');
      const anvilDown = anvil && Math.min(...anvil.points.map((p) => p.y)) > GROUND_Y - 80;
      if (egg.y > GROUND_Y + 40) {
        showMessage(game, 'The egg cracked! Build a roof over it and try again.', 4);
        game.challenge = null;
      } else if (anvilDown) {
        c.won = true;
        c.stars = 3;
        showMessage(game, 'The egg survived! Shelter held — 3 stars.', 5);
        game.score += 300;
        game.challenge = null;
      }
    }
  }
}

export function detonate(game, x, y) {
  explode(game.world, x, y, BOMB_RADIUS, BOMB_FORCE, (stick) => onStickBreak(game, stick, 1));
  addParticles(game, x, y, 26, ['#ff9a3c', '#ffd34d', '#5a5a5a', '#ffffff'], 7, 0.9, 4);
  game.rings.push({ x, y, r: 6, max: BOMB_RADIUS, age: 0 });
  game.shake = 9;
}

export function clearPlayerShapes(game) {
  for (const s of [...game.shapes]) {
    if (s.keep) continue;
    removeShape(game.world, s);
    untrackShape(game, s.id);
  }
}

export function resetGame(game, seed = 1) {
  game.world = createWorld();
  game.shapes = [];
  game.particles = [];
  game.rings = [];
  game.score = 0;
  game.broken = 0;
  game.challenge = null;
  game.boulder = null;
  game.egg = null;
  game.anvilTimer = 0;
  game.seed = seed;
  game.time = 0;
  // A small starter build so the yard never opens empty.
  for (const s of makeTower(game.world, 300, GROUND_Y, 3)) {
    s.keep = true;
    trackShape(game, s);
  }
  const ball = makeBall(game.world, 980, 200, 20, 'rubber');
  ball.keep = true;
  trackShape(game, ball);
  const car = makeCar(game.world, 1080, GROUND_Y - 25);
  car.keep = true;
  trackShape(game, car);
}

export function startChallenge(game, id) {
  resetGame(game, game.seed + 1);
  if (id === 'bridge') {
    game.world.grounds = [makeGround(0, 520, GROUND_Y), makeGround(760, VIEW.width, GROUND_Y)];
    // A sloped steel beam: the boulder drops onto it and rolls down
    // toward the gap, so the player only has to build the bridge.
    const ramp = makeBeam(game.world, 320, 540, 520, 600, 'steel');
    ramp.keep = true;
    ramp.points[0].pinned = true;
    ramp.points[1].pinned = true;
    trackShape(game, ramp);
    const pad = makeBox(game.world, 860, GROUND_Y - 12, 120, 24, 'steel');
    pad.keep = true;
    trackShape(game, pad);
    const boulder = makeBall(game.world, 340, 430, 26, 'rubber', 1.6);
    boulder.keep = true;
    trackShape(game, boulder);
    game.boulder = boulder;
    game.challenge = { id: 'bridge', title: 'Bridge the Gap', goal: 'Build a bridge over the pit so the boulder rolls to the steel pad.' };
    showMessage(game, 'Bridge the Gap: span the pit, then nudge the boulder across.', 5);
  }
  if (id === 'topple') {
    for (const s of makeTower(game.world, 460, GROUND_Y, 5)) {
      s.topple = true;
      s.keep = true;
      trackShape(game, s);
    }
    game.ballsLeft = 3;
    game.challenge = { id: 'topple', title: 'Tower Topple', goal: 'Knock 80% of the tower down with 3 wrecking balls.' };
    showMessage(game, 'Tower Topple: hang a wrecking ball (key 0) and swing it into the tower.', 5);
  }
  if (id === 'shelter') {
    const pedestal = makeBox(game.world, 640, GROUND_Y - 20, 120, 40, 'steel');
    pedestal.keep = true;
    trackShape(game, pedestal);
    const egg = makeBall(game.world, 640, GROUND_Y - 70, 14, 'glass', 0.6);
    egg.keep = true;
    egg.kind = 'egg';
    trackShape(game, egg);
    game.egg = egg;
    game.anvilTimer = 6;
    game.challenge = { id: 'shelter', title: 'Egg Shelter', goal: 'Build a shelter over the egg before the anvil drops.' };
    showMessage(game, 'Egg Shelter: the anvil drops in 6 seconds — build a roof over the egg!', 5);
  }
  game.mode = id;
}

export function backToSandbox(game) {
  game.mode = MODE_SANDBOX;
  resetGame(game, game.seed);
  showMessage(game, 'Sandbox: build anything, then break it.', 3);
}
