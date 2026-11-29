// Shape factories: each one turns a few points and sticks into a thing
// the player can see, build with and break. Every shape gets an id so
// tools can pick it up, erase it or count it.
import { MATERIALS } from './config.js';
import { addPoint, addStick, makePoint, makeStick, newShapeId } from './physics.js';

function body(world, shapeId, kind, material, points, sticks) {
  return { id: shapeId, kind, material, points, sticks };
}

export function makeBox(world, cx, cy, w, h, material = 'wood') {
  const id = newShapeId();
  const hw = w / 2, hh = h / 2;
  const mat = MATERIALS[material];
  const tl = makePoint(cx - hw, cy - hh, 3, mat.density, id);
  const tr = makePoint(cx + hw, cy - hh, 3, mat.density, id);
  const br = makePoint(cx + hw, cy + hh, 3, mat.density, id);
  const bl = makePoint(cx - hw, cy + hh, 3, mat.density, id);
  const points = [tl, tr, br, bl];
  for (const p of points) addPoint(world, p);
  const sticks = [
    makeStick(tl, tr, material, 5), makeStick(tr, br, material, 5),
    makeStick(br, bl, material, 5), makeStick(bl, tl, material, 5),
    makeStick(tl, br, material, 3), makeStick(tr, bl, material, 3),
  ];
  for (const s of sticks) addStick(world, s);
  return body(world, id, 'box', material, points, sticks);
}

export function makeBall(world, x, y, radius, material = 'rubber', weight = 1) {
  const id = newShapeId();
  const mat = MATERIALS[material];
  const p = makePoint(x, y, radius, mat.density * weight, id);
  addPoint(world, p);
  return body(world, id, 'ball', material, [p], []);
}

export function makeBeam(world, x1, y1, x2, y2, material = 'wood', endA = null, endB = null) {
  const id = newShapeId();
  const a = endA ?? makePoint(x1, y1, 3, MATERIALS[material].density, id);
  const b = endB ?? makePoint(x2, y2, 3, MATERIALS[material].density, id);
  if (!endA) addPoint(world, a);
  if (!endB) addPoint(world, b);
  const s = makeStick(a, b, material, 7);
  addStick(world, s);
  return body(world, id, 'beam', material, [a, b], [s]);
}

// The nearest existing point to (x, y) within maxDist, so a beam or rope
// a player draws snaps onto the structure it touches instead of floating
// beside it.
export function snapToPoint(world, x, y, maxDist = 18) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function makeRope(world, x1, y1, x2, y2, segments = 8, startPoint = null) {
  const id = newShapeId();
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    points.push(makePoint(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2, 0.5, id));
  }
  if (startPoint) points[0] = startPoint;
  for (const p of points) {
    if (!world.points.includes(p)) addPoint(world, p);
  }
  const sticks = [];
  for (let i = 0; i < segments; i++) {
    const s = makeStick(points[i], points[i + 1], 'rope', 3);
    sticks.push(s);
    addStick(world, s);
  }
  return body(world, id, 'rope', 'rope', points, sticks);
}

export function makeWheel(world, x, y, radius = 22) {
  const id = newShapeId();
  const p = makePoint(x, y, radius, 0.8, id);
  addPoint(world, p);
  return body(world, id, 'wheel', 'rubber', [p], []);
}

export function makeCar(world, x, y) {
  const id = newShapeId();
  const mat = MATERIALS.steel;
  const tl = makePoint(x - 34, y - 16, 3, mat.density, id);
  const tr = makePoint(x + 34, y - 16, 3, mat.density, id);
  const br = makePoint(x + 34, y + 6, 3, mat.density, id);
  const bl = makePoint(x - 34, y + 6, 3, mat.density, id);
  const wheelL = makePoint(x - 22, y + 12, 13, 0.8, id);
  const wheelR = makePoint(x + 22, y + 12, 13, 0.8, id);
  const points = [tl, tr, br, bl, wheelL, wheelR];
  for (const p of points) addPoint(world, p);
  const sticks = [
    makeStick(tl, tr, 'steel', 5), makeStick(tr, br, 'steel', 5),
    makeStick(br, bl, 'steel', 5), makeStick(bl, tl, 'steel', 5),
    makeStick(tl, br, 'steel', 3), makeStick(tr, bl, 'steel', 3),
    makeStick(bl, wheelL, 'steel', 4), makeStick(br, wheelR, 'steel', 4),
    makeStick(wheelL, wheelR, 'steel', 4),
  ];
  for (const s of sticks) addStick(world, s);
  return body(world, id, 'car', 'steel', points, sticks);
}

// A wrecking ball hung from a crane point at the top of the screen.
export function makeWreckingBall(world, x, anchorY = 40) {
  const id = newShapeId();
  const anchor = makePoint(x, anchorY, 2, 1, id);
  anchor.pinned = true;
  const chain = [anchor];
  const segments = 7;
  for (let i = 1; i <= segments; i++) {
    chain.push(makePoint(x, anchorY + (i * 26), 2, 0.5, id));
  }
  const ball = makePoint(x, anchorY + segments * 26 + 26, 26, 0.22, id);
  chain.push(ball);
  for (const p of chain) addPoint(world, p);
  const sticks = [];
  for (let i = 0; i < chain.length - 1; i++) {
    const s = makeStick(chain[i], chain[i + 1], 'rope', 3);
    sticks.push(s);
    addStick(world, s);
  }
  return body(world, id, 'wreck', 'steel', chain, sticks);
}

// A tidy tower of boxes, the demolition target. Boxes are 2 px smaller
// than their grid spacing: flush-stacked boxes would share exact corner
// positions, and coincident points make the collision solver eject them.
export function makeTower(world, baseX, baseY, floors, boxSize = 56) {
  const shapes = [];
  const h = boxSize - 4;
  // Boxes are 8 px smaller than their grid spacing: corner points of
  // neighbouring boxes stay further apart than their 6 px contact
  // distance, so the stack never repels itself apart.
  const s = h - 8;
  for (let f = 0; f < floors; f++) {
    const y = baseY - f * h - h / 2;
    // One box per floor, all centred: each box rests squarely on the
    // one below. Side-by-side boxes put a bottom point on a knife edge
    // over the joint between the two boxes underneath, and it slides off.
    shapes.push(makeBox(world, baseX, y, s, s, f % 3 === 2 ? 'glass' : 'wood'));
  }
  // Weld each floor to the one below with crossed sticks: two separate
  // boxes in resting contact slowly walk themselves apart under load
  // (the contact pushes have a sideways component that rectifies), so
  // the tower needs its floors tied together. The welds are wood, so a
  // wrecking ball or bomb still breaks the tower apart.
  for (let f = 1; f < shapes.length; f++) {
    const upper = shapes[f];
    const lower = shapes[f - 1];
    const w1 = makeStick(upper.points[3], lower.points[1], 'wood', 3);
    const w2 = makeStick(upper.points[2], lower.points[0], 'wood', 3);
    addStick(world, w1);
    addStick(world, w2);
    upper.sticks.push(w1, w2);
  }
  return shapes;
}

// A truss bridge across a gap, pinned at both ends: a top chord, a bottom
// chord and diagonals between them, so it holds weight instead of sagging
// apart the way a row of loose planks would.
export function makeBridge(world, x1, x2, y, panels = 12, startPoint = null, endPoint = null) {
  const id = newShapeId();
  const step = (x2 - x1) / panels;
  const top = [];
  const bottom = [];
  for (let i = 0; i <= panels; i++) {
    const x = x1 + step * i;
    // A slight upward camber: the deck sags flat under weight instead of
    // dipping into a bowl the boulder cannot climb out of. sin^2 keeps
    // the entry flat so the boulder rolls on instead of meeting a hump.
    const s = Math.sin((Math.PI * i) / panels);
    const arch = 18 * s * s;
    // Share the anchor points when given (e.g. the ramp's end): two
    // separate points at the same spot make a bump the boulder wedges on.
    if (i === 0 && startPoint) top.push(startPoint);
    else if (i === panels && endPoint) top.push(endPoint);
    else top.push(makePoint(x, y - arch, 3, 0.3, id));
    bottom.push(makePoint(x, y + 16 - arch, 3, 0.3, id));
  }
  const points = [...top, ...bottom];
  // A shared anchor point is already in the world: adding it twice
  // leaves two coincident points that eject each other and warp the deck.
  for (const p of points) {
    if (!world.points.includes(p)) addPoint(world, p);
  }
  top[0].pinned = true;
  bottom[0].pinned = true;
  top[panels].pinned = true;
  bottom[panels].pinned = true;
  const sticks = [];
  const link = (a, b, material, width) => {
    const s = makeStick(a, b, material, width);
    sticks.push(s);
    addStick(world, s);
  };
  for (let i = 0; i < panels; i++) {
    link(top[i], top[i + 1], 'wood', 7);
    link(bottom[i], bottom[i + 1], 'wood', 7);
    link(top[i], bottom[i], 'wood', 4);
    link(top[i], bottom[i + 1], 'wood', 4);
  }
  link(top[panels], bottom[panels], 'wood', 4);
  return body(world, id, 'bridge', 'wood', points, sticks);
}
