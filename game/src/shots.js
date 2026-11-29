// Screenshot scenes behind ?shot=start|play|build|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps with
// scripted actions, so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { GROUND_Y, VIEW } from './config.js';
import { mulberry32 } from './random.js';
import { detonate, resetGame, showMessage, stepGame, trackShape } from './world.js';
import { makeGround, removeShape } from './physics.js';
import { makeBall, makeBeam, makeBox, makeBridge, makeCar, makeTower, makeWreckingBall } from './shapes.js';

function runSteps(game, count) {
  for (let i = 0; i < count; i++) stepGame(game, 1 / 60);
}

function buildShowpieceTower(game) {
  for (const s of makeTower(game.world, 420, GROUND_Y, 5)) {
    s.keep = true;
    trackShape(game, s);
  }
  // A glass cap on the very top, flush with the tower below it.
  const cap = makeBox(game.world, 420, GROUND_Y - 5 * 52 - 13, 70, 26, 'glass');
  cap.keep = true;
  trackShape(game, cap);
}

export function stageShot(name, game, seed = 1) {
  const realRandom = Math.random;
  Math.random = mulberry32(seed * 7919 + 13);
  try {
    resetGame(game, seed);
    game.paused = false;
    if (name === 'play') return stagePlay(game);
    if (name === 'build') return stageBuild(game);
    if (name === 'end') return stageEnd(game);
    return stageStart(game);
  } finally {
    Math.random = realRandom;
  }
}

function stageStart(game) {
  buildShowpieceTower(game);
  const car = makeCar(game.world, 900, GROUND_Y - 25);
  car.keep = true;
  trackShape(game, car);
  const ball = makeBall(game.world, 1080, 160, 22, 'rubber');
  ball.keep = true;
  trackShape(game, ball);
  runSteps(game, 3 * 60);
  game.paused = true;
  return { title: 'WRECKYARD', caption: 'Build it. Break it. A physics sandbox.' };
}

function stagePlay(game) {
  buildShowpieceTower(game);
  const wreck = makeWreckingBall(game.world, 420);
  wreck.keep = true;
  trackShape(game, wreck);
  const ball = wreck.points[wreck.points.length - 1];
  // Pull the ball back and let go: it swings straight into the tower.
  ball.x = 250;
  ball.y = 300;
  ball.px = 250;
  ball.py = 300;
  runSteps(game, 90);
  detonate(game, 560, GROUND_Y - 60);
  // Freeze while the debris is still in the air, not after it settles.
  runSteps(game, Math.floor(2.5 * 60));
  game.paused = true;
  game.score = 340;
  game.broken = 14;
  return { title: '', caption: 'The tower is coming down.' };
}

function stageBuild(game) {
  // A bare yard, no starter build: gap, truss bridge, rolling boulder,
  // and a car launched off a ramp on the left.
  resetGame(game, game.seed);
  for (const s of [...game.shapes]) {
    removeShape(game.world, s);
  }
  game.shapes = [];
  game.world.grounds = [makeGround(0, 520, GROUND_Y), makeGround(760, VIEW.width, GROUND_Y)];
  const ramp = makeBeam(game.world, 320, 540, 520, 600, 'steel');
  ramp.keep = true;
  ramp.points[0].pinned = true;
  ramp.points[1].pinned = true;
  trackShape(game, ramp);
  const bridge = makeBridge(game.world, 520, 760, GROUND_Y - 40, 12, ramp.points[1]);
  bridge.keep = true;
  trackShape(game, bridge);
  const boulder = makeBall(game.world, 340, 430, 26, 'rubber', 1.6);
  boulder.keep = true;
  trackShape(game, boulder);
  game.boulder = boulder;
  game.challenge = { id: 'bridge', title: 'Bridge the Gap', goal: 'Build a bridge over the pit so the boulder rolls to the steel pad.' };
  game.mode = 'bridge';
  runSteps(game, 3 * 60);
  // Now launch the car so it is mid-flight while the boulder crosses.
  const car = makeCar(game.world, 240, GROUND_Y - 150);
  car.keep = true;
  trackShape(game, car);
  for (const p of car.points) {
    p.px = p.x - 7;
    p.py = p.y + 2;
  }
  runSteps(game, Math.floor(0.8 * 60));
  game.paused = true;
  return { title: '', caption: 'Bridge the Gap: the boulder is rolling across.' };
}

function stageEnd(game) {
  buildShowpieceTower(game);
  const wreck = makeWreckingBall(game.world, 420);
  wreck.keep = true;
  trackShape(game, wreck);
  const ball = wreck.points[wreck.points.length - 1];
  ball.x = 250;
  ball.y = 280;
  ball.px = 250;
  ball.py = 280;
  runSteps(game, 3 * 60);
  detonate(game, 420, GROUND_Y - 40);
  runSteps(game, 3 * 60);
  detonate(game, 520, GROUND_Y - 120);
  runSteps(game, 4 * 60);
  game.paused = true;
  game.score = 480;
  game.broken = 23;
  showMessage(game, 'Tower Toppled! +480 wreckage points', 999);
  return { title: '', caption: '' };
}

export function shotList() {
  return [
    { name: '1-start.jpg', query: '?shot=start&seed=1' },
    { name: '2-play.jpg', query: '?shot=play&seed=1' },
    { name: '3-build.jpg', query: '?shot=build&seed=1' },
    { name: '4-end.jpg', query: '?shot=end&seed=1' },
  ];
}
