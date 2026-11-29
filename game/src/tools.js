// Tools: what each toolbar button does with the pointer. A tool turns a
// press and a drag into a shape, a pin, a bang or a grab.
import { MATERIALS } from './config.js';
import { detonate, showMessage, trackShape, untrackShape } from './world.js';
import { removeShape } from './physics.js';
import { makeBall, makeBeam, makeBox, makeCar, makeRope, makeWheel, makeWreckingBall, snapToPoint } from './shapes.js';
import { playBoom, playClick, playPop } from './audio.js';

export function createTools(game) {
  return {
    game,
    current: 'grab',
    dragStart: null,
    dragNow: null,
    grabbed: null,
    grabOffset: { x: 0, y: 0 },
    placed: [],
  };
}

export function setTool(tools, id) {
  tools.current = id;
  tools.dragStart = null;
  tools.dragNow = null;
  tools.grabbed = null;
  playClick();
}

function nearestPoint(game, x, y, maxDist = 26) {
  let best = null;
  let bestD = maxDist;
  for (const p of game.world.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function shapeAt(game, x, y, maxDist = 30) {
  const p = nearestPoint(game, x, y, maxDist);
  if (!p) return null;
  return game.shapes.find((s) => s.id === p.shape) || null;
}

export function pointerDown(tools, x, y) {
  const game = tools.game;
  const t = tools.current;
  if (t === 'grab') {
    const p = nearestPoint(game, x, y, 34);
    if (p) {
      tools.grabbed = p;
      tools.grabOffset = { x: p.x - x, y: p.y - y };
      if (p.pinned) p.pinned = false;
    }
    return;
  }
  if (t === 'erase') {
    const shape = shapeAt(game, x, y);
    if (shape && !shape.keep) {
      removeShape(game.world, shape);
      untrackShape(game, shape.id);
      playPop();
    }
    return;
  }
  if (t === 'pin') {
    const p = nearestPoint(game, x, y, 26);
    if (p) {
      p.pinned = !p.pinned;
      playClick();
    }
    return;
  }
  if (t === 'bomb') {
    detonate(game, x, y);
    playBoom();
    return;
  }
  if (t === 'ball') {
    const s = makeBall(game.world, x, y, 20, 'rubber');
    trackShape(game, s);
    tools.placed.push(s);
    playPop();
    return;
  }
  if (t === 'wheel') {
    const s = makeWheel(game.world, x, y, 22);
    trackShape(game, s);
    tools.placed.push(s);
    playPop();
    return;
  }
  if (t === 'car') {
    const s = makeCar(game.world, x, y);
    trackShape(game, s);
    tools.placed.push(s);
    playPop();
    return;
  }
  if (t === 'wreck') {
    const s = makeWreckingBall(game.world, x);
    trackShape(game, s);
    tools.placed.push(s);
    if (game.mode === 'topple') game.ballsLeft = Math.max(0, game.ballsLeft - 1);
    playPop();
    showMessage(game, 'Wrecking ball hung — grab it, pull it back and let go.', 3);
    return;
  }
  tools.dragStart = { x, y };
  tools.dragNow = { x, y };
}

export function pointerMove(tools, x, y) {
  const game = tools.game;
  if (tools.grabbed) {
    const p = tools.grabbed;
    const tx = x + tools.grabOffset.x;
    const ty = y + tools.grabOffset.y;
    p.px = p.x - (tx - p.x) * 0.4;
    p.py = p.y - (ty - p.y) * 0.4;
    p.x = tx;
    p.y = ty;
    return;
  }
  if (tools.dragStart) tools.dragNow = { x, y };
}

export function pointerUp(tools, x, y) {
  const game = tools.game;
  if (tools.grabbed) {
    tools.grabbed = null;
    return;
  }
  if (!tools.dragStart) return;
  const a = tools.dragStart;
  const b = { x, y };
  tools.dragStart = null;
  tools.dragNow = null;
  const t = tools.current;
  if (t === 'box') {
    const w = Math.max(24, Math.abs(b.x - a.x));
    const h = Math.max(24, Math.abs(b.y - a.y));
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    const s = makeBox(game.world, cx, cy, w, h, 'wood');
    trackShape(game, s);
    tools.placed.push(s);
    playPop();
  }
  if (t === 'beam') {
    if (Math.hypot(b.x - a.x, b.y - a.y) < 20) return;
    // Snap each end onto a nearby point so beams join into structures.
    const endA = snapToPoint(game.world, a.x, a.y);
    const endB = snapToPoint(game.world, b.x, b.y);
    const s = makeBeam(game.world, a.x, a.y, b.x, b.y, 'wood', endA, endB);
    trackShape(game, s);
    tools.placed.push(s);
    playPop();
  }
  if (t === 'rope') {
    if (Math.hypot(b.x - a.x, b.y - a.y) < 30) return;
    const start = snapToPoint(game.world, a.x, a.y);
    const s = makeRope(game.world, a.x, a.y, b.x, b.y, 8, start);
    trackShape(game, s);
    tools.placed.push(s);
    playPop();
  }
}

export function undoLast(tools) {
  const game = tools.game;
  const shape = tools.placed.pop();
  if (!shape) {
    showMessage(game, 'Nothing to undo.', 2);
    return;
  }
  removeShape(game.world, shape);
  untrackShape(game, shape.id);
  playClick();
}

export function previewFor(tools) {
  if (!tools.dragStart || !tools.dragNow) return null;
  const a = tools.dragStart, b = tools.dragNow;
  if (tools.current === 'box') {
    return { kind: 'box', x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
  }
  if (tools.current === 'beam' || tools.current === 'rope') {
    return { kind: tools.current, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  }
  return null;
}

export function materialLabel() {
  return MATERIALS.wood.name;
}
