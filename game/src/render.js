// Canvas drawing: the sky, the yard, every material and every particle.
// Nothing here changes the world; it only reads it.
import { GROUND_Y, MATERIALS, VIEW } from './config.js';

function sky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#6db9f2');
  grad.addColorStop(0.55, '#a8d8f8');
  grad.addColorStop(1, '#e8f6ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun with a soft glow.
  const sx = 1120, sy = 90;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 90);
  glow.addColorStop(0, 'rgba(255, 244, 180, 0.95)');
  glow.addColorStop(1, 'rgba(255, 244, 180, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 90, sy - 90, 180, 180);
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath();
  ctx.arc(sx, sy, 34, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 6) % 1500) - 110;
    const cy = 70 + i * 38;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 38, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36, cy + 8, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8fc97e';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = 0; x <= VIEW.width; x += 16) {
    ctx.lineTo(x, GROUND_Y - 46 - Math.sin(x / 260) * 26 - Math.sin(x / 97) * 10);
  }
  ctx.lineTo(VIEW.width, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function ground(ctx, grounds) {
  for (const g of grounds) {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(g.x1, g.y, g.x2 - g.x1, VIEW.height - g.y);
    ctx.fillStyle = '#5d9c4a';
    ctx.fillRect(g.x1, g.y, g.x2 - g.x1, 12);
    ctx.fillStyle = '#4c8a3e';
    ctx.fillRect(g.x1, g.y + 12, g.x2 - g.x1, 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let x = g.x1 + 14; x < g.x2; x += 46) {
      ctx.fillRect(x, g.y + 26, 18, 5);
    }
  }
}

function drawStick(ctx, s) {
  if (s.broken) return;
  const mat = MATERIALS[s.material] || MATERIALS.wood;
  const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const half = s.width / 2;
  ctx.beginPath();
  ctx.moveTo(s.a.x + nx * half, s.a.y + ny * half);
  ctx.lineTo(s.b.x + nx * half, s.b.y + ny * half);
  ctx.lineTo(s.b.x - nx * half, s.b.y - ny * half);
  ctx.lineTo(s.a.x - nx * half, s.a.y - ny * half);
  ctx.closePath();
  ctx.fillStyle = mat.color;
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (s.material === 'wood') {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo((s.a.x + s.b.x) / 2 - nx * half * 0.4, (s.a.y + s.b.y) / 2 - ny * half * 0.4);
    ctx.lineTo((s.a.x + s.b.x) / 2 + nx * half * 0.4, (s.a.y + s.b.y) / 2 + ny * half * 0.4);
    ctx.stroke();
  }
  if (s.material === 'steel') {
    ctx.fillStyle = mat.dark;
    const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
    ctx.beginPath();
    ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.material === 'glass') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.a.x + nx * half * 0.5, s.a.y + ny * half * 0.5);
    ctx.lineTo(s.b.x + nx * half * 0.5, s.b.y + ny * half * 0.5);
    ctx.stroke();
  }
}

function drawBall(ctx, shape) {
  const p = shape.points[0];
  const mat = MATERIALS[shape.material] || MATERIALS.rubber;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fillStyle = mat.color;
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fill();
  if (shape.kind === 'egg') {
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r * 0.72, p.r * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3f45';
    ctx.beginPath();
    ctx.arc(p.x - 4, p.y - 2, 1.8, 0, Math.PI * 2);
    ctx.arc(p.x + 4, p.y - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWheel(ctx, shape) {
  const p = shape.points[0];
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fillStyle = '#22252a';
  ctx.fill();
  ctx.strokeStyle = '#0f1113';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = '#8a97a3';
  ctx.fill();
  ctx.strokeStyle = '#5f6b76';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#3a3f45';
  ctx.fill();
}

function drawBoxFill(ctx, shape) {
  const pts = shape.points.slice(0, 4);
  const mat = MATERIALS[shape.material] || MATERIALS.wood;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = mat.color;
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (shape.material === 'wood') {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 1;
    const cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(cx, cy);
    ctx.moveTo(pts[1].x, pts[1].y);
    ctx.lineTo(cx, cy);
    ctx.stroke();
  }
  if (shape.material === 'glass') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x + 8, pts[0].y + 8);
    ctx.lineTo(pts[2].x - 8, pts[2].y - 8);
    ctx.stroke();
  }
  if (shape.kind === 'anvil') {
    ctx.fillStyle = '#2c3138';
    ctx.fillRect(Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), 90, 12);
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    ctx.restore();
  }
}

function drawRings(ctx, rings) {
  for (const r of rings) {
    const t = r.r / r.max;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - t)})`;
    ctx.lineWidth = 3 * (1 - t) + 1;
    ctx.stroke();
  }
}

export function drawWorld(ctx, game, preview) {
  ctx.save();
  if (game.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  sky(ctx, game.time);
  ground(ctx, game.world.grounds);
  for (const shape of game.shapes) {
    if (shape.kind === 'box' || shape.kind === 'anvil') drawBoxFill(ctx, shape);
    else if (shape.kind === 'ball' || shape.kind === 'egg') drawBall(ctx, shape);
    else if (shape.kind === 'wheel') drawWheel(ctx, shape);
    else if (shape.kind === 'car') {
      drawBoxFill(ctx, shape);
      for (const p of shape.points.slice(4)) {
        drawWheel(ctx, { points: [p], material: 'rubber' });
      }
    } else {
      for (const s of shape.sticks) drawStick(ctx, s);
      if (shape.kind === 'wreck') {
        drawBall(ctx, { points: [shape.points[shape.points.length - 1]], material: 'steel' });
      }
    }
  }
  // Pins show as small red dots.
  for (const p of game.world.points) {
    if (!p.pinned) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#e23b3b';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  drawParticles(ctx, game.particles);
  drawRings(ctx, game.rings);
  if (preview) drawPreview(ctx, preview);
  ctx.restore();
}

function drawPreview(ctx, preview) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#ffffff';
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2;
  if (preview.kind === 'box') {
    ctx.strokeRect(preview.x, preview.y, preview.w, preview.h);
  } else if (preview.kind === 'beam' || preview.kind === 'rope') {
    ctx.beginPath();
    ctx.moveTo(preview.x1, preview.y1);
    ctx.lineTo(preview.x2, preview.y2);
    ctx.stroke();
  } else if (preview.kind === 'ball' || preview.kind === 'wheel') {
    ctx.beginPath();
    ctx.arc(preview.x, preview.y, preview.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
