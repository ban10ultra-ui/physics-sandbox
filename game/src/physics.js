// WRECKYARD physics: a verlet point-mass engine. Bodies are clouds of
// points joined by sticks; boxes are four points with edge and diagonal
// sticks, ropes are chains of points, balls and wheels are single points
// with a radius. Nothing here knows about drawing or input.
import { AIR_DRAG, GRAVITY, STICK_ITERATIONS, VIEW } from './config.js';

let nextPointId = 1;
let nextStickId = 1;
let nextShapeId = 1;

export function newShapeId() {
  return nextShapeId++;
}

export function makePoint(x, y, radius, weight, shapeId) {
  return {
    id: nextPointId++,
    x, y, px: x, py: y,
    r: radius,
    w: weight,
    shape: shapeId,
    pinned: false,
    grounded: false,
  };
}

export function makeStick(a, b, material, width) {
  // Mark the endpoints: a big ball rolling on this stick meets it through
  // the stick's smooth capsule, not as a bump over each endpoint circle.
  a.isStickEnd = true;
  b.isStickEnd = true;
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  return {
    id: nextStickId++,
    a, b, rest,
    material,
    width: width ?? 6,
    broken: false,
    strain: 0,
  };
}

// One solid strip of ground the points can rest on. A gap between two
// strips is a pit, which the bridge challenge uses.
export function makeGround(x1, x2, y) {
  return { x1, x2, y };
}

export function createWorld() {
  return {
    points: [],
    sticks: [],
    grounds: [makeGround(0, VIEW.width, 640)],
    gravityFactor: 1,
    wind: 0,
    time: 0,
    impacts: [],
  };
}

export function addPoint(world, point) {
  world.points.push(point);
  return point;
}

export function addStick(world, stick) {
  world.sticks.push(stick);
  return stick;
}

export function removeShape(world, shape) {
  const deadSticks = new Set(shape.sticks);
  world.sticks = world.sticks.filter((s) => !deadSticks.has(s));
  const deadPoints = new Set(world.points.filter((p) => p.shape === shape.id));
  world.points = world.points.filter((p) => p.shape !== shape.id);
  // A weld stick from a neighbour still references a removed point: drop
  // it too, or the solver keeps dragging the neighbour toward a ghost.
  world.sticks = world.sticks.filter((s) => !deadPoints.has(s.a) && !deadPoints.has(s.b));
}

function applyForces(world) {
  const g = GRAVITY * world.gravityFactor;
  for (const p of world.points) {
    if (p.pinned) continue;
    const vx = (p.x - p.px) * AIR_DRAG;
    const vy = (p.y - p.py) * AIR_DRAG;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + world.wind;
    p.y += vy + g;
  }
}

function solveSticks(world, onBreak) {
  for (const s of world.sticks) {
    if (s.broken) continue;
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - s.rest) / dist;
    s.strain = Math.abs(dist - s.rest) / s.rest;
    if (s.strain > 0.5 && onBreak) onBreak(s, s.strain);
    const wa = s.a.pinned ? 0 : s.a.w;
    const wb = s.b.pinned ? 0 : s.b.w;
    const sum = wa + wb;
    if (sum === 0) continue;
    const fa = (wa / sum) * diff;
    const fb = (wb / sum) * diff;
    s.a.x += dx * fa;
    s.a.y += dy * fa;
    s.b.x -= dx * fb;
    s.b.y -= dy * fb;
  }
}

function collideGround(world) {
  for (const p of world.points) {
    if (p.pinned) continue;
    p.grounded = false;
    for (const g of world.grounds) {
      if (p.x < g.x1 - p.r || p.x > g.x2 + p.r) continue;
      if (p.y + p.r > g.y && p.y < g.y + 60) {
        const impact = p.y - p.py;
        if (impact > 3.5) {
          world.impacts.push({ x: p.x, y: g.y, force: impact, kind: 'ground' });
        }
        p.y = g.y - p.r;
        // Friction: flat points grip hard, round ones keep rolling.
        const keep = p.r >= 10 ? 0.997 : 0.82;
        const vx = p.x - p.px;
        p.px = p.x - vx * keep;
        p.grounded = true;
      }
    }
    if (p.x < p.r) { p.x = p.r; p.px = p.x; }
    if (p.x > VIEW.width - p.r) { p.x = VIEW.width - p.r; p.px = p.x; }
    if (p.y < p.r) { p.y = p.r; p.py = p.y; }
  }
}

function collideCircles(world) {
  const pts = world.points;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      if (a.shape === b.shape && a.r < 2 && b.r < 2) continue;
      // A stick endpoint never circle-collides: a point resting on a
      // stick meets it through the stick's smooth capsule. The endpoint
      // circle is a knife edge — a box corner sitting exactly above the
      // corner of the box below gets a radial push whose sideways part
      // grows with any microscopic asymmetry, so a stacked tower walks
      // itself apart and slides off. Beams joined end to end and boxes
      // sitting flush are the same non-event, so skipping is safe.
      if (a.isStickEnd || b.isStickEnd) continue;
      const min = a.r + b.r;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      // Near-coincident points (e.g. the shared corners of two flush
      // boxes) would divide by a near-zero distance and launch apart
      // violently; separate them along a fixed axis by a bounded push.
      let d = Math.sqrt(d2);
      let nx = dx, ny = dy;
      if (d < 0.5) { nx = 0.5; ny = 0; d = 0.5; }
      const overlap = (min - d) / d;
      const wa = a.pinned ? 0 : a.w;
      const wb = b.pinned ? 0 : b.w;
      const sum = wa + wb;
      if (sum === 0) continue;
      a.x -= nx * overlap * (wa / sum);
      a.y -= ny * overlap * (wa / sum);
      b.x += nx * overlap * (wb / sum);
      b.y += ny * overlap * (wb / sum);
    }
  }
}

// Push a point out of a stick's capsule so boxes and beams feel solid.
// applyFriction gates the tangential friction (see stepWorld): the
// positional push runs every solver pass, the friction only once.
function collidePointStick(world, applyFriction = true) {
  for (const p of world.points) {
    if (p.pinned) continue;
    for (const s of world.sticks) {
      if (s.broken || s.a === p || s.b === p) continue;
      // A point never collides with a stick of its own shape: the
      // shape's rigidity comes from its sticks, and a corner clipping
      // its own diagonal stick (45 degrees) converts a straight fall
      // into sideways velocity, so a stacked box walks itself off.
      if (s.a.shape === p.shape) continue;
      const half = s.width / 2 + p.r * 0.5;
      const ax = s.a.x, ay = s.a.y, bx = s.b.x, by = s.b.y;
      const abx = bx - ax, aby = by - ay;
      const len2 = abx * abx + aby * aby;
      if (len2 === 0) continue;
      let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const dx = p.x - cx, dy = p.y - cy;
      const d = Math.hypot(dx, dy);
      if (d >= half) continue;
      // Push direction: near the middle of the stick, along its normal
      // on the side the point approached from; at an END of the stick,
      // radially away from the endpoint. A normal is meaningless at the
      // end (the capsule is a semicircle there), and the arbitrary sign
      // choice turned a straight landing into sideways velocity — a box
      // stacked exactly on another box walked itself off.
      const len = Math.sqrt(len2);
      let nx, ny;
      if (t === 0) {
        const ed = Math.hypot(p.x - ax, p.y - ay);
        if (ed >= 0.5) { nx = (p.x - ax) / ed; ny = (p.y - ay) / ed; }
        else { nx = 0; ny = -1; }
      } else if (t === 1) {
        const ed = Math.hypot(p.x - bx, p.y - by);
        if (ed >= 0.5) { nx = (p.x - bx) / ed; ny = (p.y - by) / ed; }
        else { nx = 0; ny = -1; }
      } else {
        nx = -aby / len; ny = abx / len;
        const pdx = p.px - cx, pdy = p.py - cy;
        const pd = Math.hypot(pdx, pdy);
        if (pd > 0.5) {
          if (nx * pdx + ny * pdy < 0) { nx = -nx; ny = -ny; }
        } else if (d >= 0.5) {
          if (nx * dx + ny * dy < 0) { nx = -nx; ny = -ny; }
        } else {
          nx = 0; ny = -1;
        }
      }
      const push = half - Math.max(d, 0.5);
      // Kill the into-surface velocity (restitution ~0): without this a
      // resting point keeps its downward speed, sinks a hair each step,
      // gets pushed back out, and the jitter rectifies into a slow
      // sideways walk that topples a stacked tower on its own.
      const vx0 = p.x - p.px, vy0 = p.y - p.py;
      const vn0 = vx0 * nx + vy0 * ny;
      if (vn0 < 0) {
        p.px = p.x - (vx0 - nx * vn0 * 0.9);
        p.py = p.y - (vy0 - ny * vn0 * 0.9);
      }
      const wa = p.pinned ? 0 : p.w;
      const waEnd = s.a.pinned ? 0 : s.a.w;
      const wbEnd = s.b.pinned ? 0 : s.b.w;
      const sum = wa + waEnd + wbEnd;
      if (sum === 0) continue;
      p.x += nx * push * (wa / sum);
      p.y += ny * push * (wa / sum);
      // The leftover push goes to the stick's ends — but never to a
      // pinned end, or pins slowly drift under load and the deck sags.
      const endTotal = 1 - wa / sum;
      const aFree = s.a.pinned ? 0 : 1;
      const bFree = s.b.pinned ? 0 : 1;
      const freeCount = aFree + bFree;
      const aShare = freeCount ? endTotal * (aFree / freeCount) : 0;
      const bShare = freeCount ? endTotal * (bFree / freeCount) : 0;
      s.a.x -= nx * push * aShare;
      s.a.y -= ny * push * aShare;
      s.b.x -= nx * push * bShare;
      s.b.y -= ny * push * bShare;
      // Tangential friction: a flat point gripping a stick loses its
      // sideways velocity (boxes stop creeping across the box below);
      // a round point keeps rolling (balls and wheels keep their speed).
      if (applyFriction && s.a.shape !== p.shape) {
        const tx = abx / len, ty = aby / len;
        const vx = p.x - p.px, vy = p.y - p.py;
        const vt = vx * tx + vy * ty;
        const grip = p.r >= 10 ? 0.005 : 0.3;
        p.px += tx * vt * grip;
        p.py += ty * vt * grip;
      }
    }
  }
}

export function stepWorld(world, onBreak) {
  world.impacts = [];
  applyForces(world);
  for (let i = 0; i < STICK_ITERATIONS; i++) {
    solveSticks(world, i === 0 ? onBreak : null);
    collideGround(world);
    collideCircles(world);
    // Positional pushes every pass (a stack sinks through itself if they
    // run once); tangential friction only on the first pass, or it would
    // apply 20x per step and brake a rolling ball to a stop.
    collidePointStick(world, i === 0);
  }
  world.time += 1 / 60;
}

export function explode(world, x, y, radius, force, onBreak) {
  for (const p of world.points) {
    if (p.pinned) continue;
    const dx = p.x - x, dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius || d === 0) continue;
    const f = force * (1 - d / radius) * p.w;
    p.px -= (dx / d) * f;
    p.py -= (dy / d) * f - force * 0.35;
  }
  for (const s of world.sticks) {
    if (s.broken) continue;
    const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.85 && onBreak) onBreak(s, 1);
  }
}
