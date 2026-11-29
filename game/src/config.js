// WRECKYARD configuration: one place for every number the game tunes.
// All distances are pixels, all times are seconds, the simulation steps at 60 Hz.
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 640;
export const STEP = 1 / 60;
export const GRAVITY = 0.55;
export const AIR_DRAG = 0.999;
export const STICK_ITERATIONS = 20;
export const MAX_POINTS = 900;

export const MATERIALS = {
  wood: { color: '#b07a3f', dark: '#8a5f2c', light: '#cf9a58', breakStrain: 0.22, density: 1.0, name: 'Wood' },
  steel: { color: '#8a97a3', dark: '#5f6b76', light: '#b9c4cd', breakStrain: 0.5, density: 1.6, name: 'Steel' },
  glass: { color: '#a8d4f0', dark: '#7fb2d9', light: '#d8ecfa', breakStrain: 0.08, density: 0.7, name: 'Glass' },
  rope: { color: '#a5824f', dark: '#7d6238', light: '#c4a06b', breakStrain: 0.35, density: 0.4, name: 'Rope' },
  rubber: { color: '#3a3f45', dark: '#22252a', light: '#5a616a', breakStrain: Infinity, density: 1.0, name: 'Rubber' },
};

export const TOOL_DEFS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag parts around' },
  { id: 'box', key: '2', label: 'Box', hint: 'Drag to size a box' },
  { id: 'beam', key: '3', label: 'Beam', hint: 'Drag between two points' },
  { id: 'ball', key: '4', label: 'Ball', hint: 'Click to drop a ball' },
  { id: 'wheel', key: '5', label: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'car', key: '6', label: 'Car', hint: 'Click to park a car' },
  { id: 'rope', key: '7', label: 'Rope', hint: 'Drag to hang a rope' },
  { id: 'pin', key: '8', label: 'Pin', hint: 'Click a point to pin it' },
  { id: 'bomb', key: '9', label: 'Bomb', hint: 'Click to detonate' },
  { id: 'wreck', key: '0', label: 'Wrecking ball', hint: 'Click to hang one' },
  { id: 'erase', key: 'E', label: 'Erase', hint: 'Click a part to remove it' },
];

export const GRAVITY_MODES = [
  { id: 'moon', label: 'Moon', factor: 0.25 },
  { id: 'earth', label: 'Earth', factor: 1.0 },
  { id: 'jupiter', label: 'Jupiter', factor: 2.2 },
  { id: 'flip', label: 'Flip', factor: -1.0 },
];

export const BOMB_RADIUS = 130;
export const BOMB_FORCE = 34;
export const SCORE_PER_BREAK = 10;
export const SCORE_PER_FALLEN = 5;
