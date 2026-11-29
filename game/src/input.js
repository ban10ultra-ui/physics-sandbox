// Input: pointer and keyboard wiring. It translates browser events into
// tool calls and keeps the canvas coordinates honest when the page scales.
import { TOOL_DEFS } from './config.js';
import { pointerDown, pointerMove, pointerUp, setTool, undoLast } from './tools.js';

export function canvasPos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

export function bindInput(canvas, tools, game, actions) {
  let down = false;
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    down = true;
    const pos = canvasPos(canvas, event);
    pointerDown(tools, pos.x, pos.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!down) return;
    const pos = canvasPos(canvas, event);
    pointerMove(tools, pos.x, pos.y);
  });
  const up = (event) => {
    if (!down) return;
    down = false;
    const pos = canvasPos(canvas, event);
    pointerUp(tools, pos.x, pos.y);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const key = event.key.toLowerCase();
    const tool = TOOL_DEFS.find((d) => d.key === key);
    if (tool) {
      setTool(tools, tool.id);
      actions.onTool(tool.id);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      actions.onPause();
    } else if (key === 'u') {
      undoLast(tools);
    } else if (key === 'g') {
      actions.onGravity();
    } else if (key === 'r') {
      actions.onReset();
    } else if (key === 'm') {
      actions.onMute();
    } else if (key === 'c') {
      actions.onClear();
    }
  });
}
