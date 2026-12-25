// Hand-drawn world sprites: cottages, the mill and tide clock, trees, wrecks,
// standing stones, lighthouses, oil cans, shells, the courier and the crescent skiff.
// Every prop is vector-painted at its world position with a soft ground shadow.

import { PALETTE, TIDE, WORLD } from './config.js';
import { TAU, clamp, mulberry32, roundRect } from './util.js';

export function groundShadow(ctx, x, y, rx, ry, alpha = 0.26) {
  ctx.save();
  ctx.fillStyle = `rgba(8, 22, 38, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.35, y + ry * 0.55, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function glow(ctx, x, y, r, rgb, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.42})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export function drawGlow(ctx, x, y, r, rgb, alpha) {
  ctx.save();
  glow(ctx, x, y, r, rgb, alpha);
  ctx.restore();
}

// ---------------------------------------------------------------- buildings

function drawHouse(ctx, p, time) {
  const { x, y, rot = 0, roof = PALETTE.roofCoral, w = 106, d = 74, seed = 0 } = p;
  ctx.save();
  groundShadow(ctx, x, y, w * 0.58, d * 0.46);
  ctx.translate(x, y);
  ctx.rotate(rot);
  // walls
  ctx.fillStyle = '#e7d2b4';
  roundRect(ctx, -w / 2, -d / 2 + 8, w, d, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(110, 80, 62, 0.35)';
  roundRect(ctx, -w / 2, d / 2 - 6, w, 14, 4);
  ctx.fill();
  // roof
  const rg = ctx.createLinearGradient(-w / 2, -d / 2, w / 2, d / 2);
  rg.addColorStop(0, roof);
  rg.addColorStop(0.55, roof);
  rg.addColorStop(1, '#5d3b4d');
  ctx.fillStyle = rg;
  roundRect(ctx, -w / 2 - 8, -d / 2 - 6, w + 16, d - 8, 9);
  ctx.fill();
  // roof ridge highlight
  ctx.strokeStyle = 'rgba(255, 236, 205, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -d / 2 + 2);
  ctx.lineTo(w / 2, -d / 2 + 2);
  ctx.stroke();
  // tiles
  ctx.strokeStyle = 'rgba(40, 22, 30, 0.22)';
  ctx.lineWidth = 1.2;
  for (let i = -w / 2 + 10; i < w / 2; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, -d / 2 - 2);
    ctx.lineTo(i + 4, d / 2 - 12);
    ctx.stroke();
  }
  // chimney + smoke
  const cx = w * 0.24;
  ctx.fillStyle = '#7f5d50';
  ctx.fillRect(cx, -d / 2 - 16, 12, 18);
  ctx.fillStyle = 'rgba(246, 236, 216, 0.18)';
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.22 + seed * 0.37 + i * 0.33) % 1;
    ctx.beginPath();
    ctx.arc(cx + 6 + Math.sin(t * 6 + i) * 5, -d / 2 - 22 - t * 34, 4 + t * 8, 0, TAU);
    ctx.fill();
  }
  // door and lit window
  ctx.fillStyle = '#4a3128';
  roundRect(ctx, -w * 0.32, d / 2 - 22, 16, 22, 3);
  ctx.fill();
  const lit = (seed + Math.floor(time * 0.4)) % 3 !== 0;
  ctx.fillStyle = lit ? 'rgba(255, 205, 120, 0.95)' : 'rgba(90, 110, 120, 0.7)';
  roundRect(ctx, -w * 0.1, d / 2 - 26, 13, 12, 2);
  ctx.fill();
  roundRect(ctx, w * 0.14, d / 2 - 26, 13, 12, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 44, 36, 0.65)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, -w * 0.1, d / 2 - 26, 13, 12, 2);
  ctx.stroke();
  if (lit) drawGlow(ctx, -w * 0.1 + 6, d / 2 - 20, 26, '255, 198, 108', 0.32);
  ctx.restore();
}

function drawMill(ctx, p, time) {
  const { x, y, rot = 0 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 46, 30);
  ctx.translate(x, y);
  ctx.rotate(rot);
  // tapered tower
  ctx.fillStyle = '#e3cdae';
  ctx.beginPath();
  ctx.moveTo(-30, 30);
  ctx.lineTo(-19, -28);
  ctx.lineTo(19, -28);
  ctx.lineTo(30, 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(110, 78, 58, 0.28)';
  ctx.beginPath();
  ctx.moveTo(8, -28);
  ctx.lineTo(19, -28);
  ctx.lineTo(30, 30);
  ctx.lineTo(12, 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.roofPlum;
  ctx.beginPath();
  ctx.moveTo(-23, -26);
  ctx.lineTo(0, -50);
  ctx.lineTo(23, -26);
  ctx.closePath();
  ctx.fill();
  // window
  ctx.fillStyle = 'rgba(255, 205, 125, 0.92)';
  roundRect(ctx, -6, -8, 12, 15, 3);
  ctx.fill();
  drawGlow(ctx, 0, 0, 34, '255, 196, 104', 0.34);
  // sails
  ctx.translate(0, -30);
  ctx.rotate(time * 0.34);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i / 4) * TAU);
    ctx.fillStyle = 'rgba(246, 236, 216, 0.9)';
    ctx.beginPath();
    ctx.moveTo(3, -3);
    ctx.lineTo(34, -9);
    ctx.lineTo(37, 4);
    ctx.lineTo(4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(91, 65, 52, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(38, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#5b4134';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawClock(ctx, p, time) {
  const { x, y } = p;
  ctx.save();
  groundShadow(ctx, x, y, 42, 30);
  ctx.translate(x, y);
  // stone plinth
  ctx.fillStyle = '#b8ad9f';
  roundRect(ctx, -38, 6, 76, 28, 7);
  ctx.fill();
  ctx.fillStyle = '#8d837c';
  roundRect(ctx, -30, 22, 60, 12, 5);
  ctx.fill();
  // dial
  const dial = ctx.createRadialGradient(-8, -34, 4, 0, -28, 40);
  dial.addColorStop(0, '#fdf2d8');
  dial.addColorStop(0.7, '#e8cd9c');
  dial.addColorStop(1, '#b58f63');
  ctx.fillStyle = dial;
  ctx.beginPath();
  ctx.arc(0, -26, 34, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6b4b36';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#7a5a40';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 26, -26 + Math.sin(a) * 26);
    ctx.lineTo(Math.cos(a) * 30, -26 + Math.sin(a) * 30);
    ctx.stroke();
  }
  // stopped hands
  ctx.strokeStyle = '#2d3a4b';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, -48);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(16, -22);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(0, -26, 4, 0, TAU);
  ctx.fill();
  // tide mark glow
  drawGlow(ctx, 0, -26, 48, '246, 198, 107', 0.2 + 0.08 * Math.sin(time * 1.6));
  ctx.restore();
}

function drawShed(ctx, p) {
  const { x, y, rot = 0, seed = 0 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 34, 24);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#d9c4a5';
  roundRect(ctx, -26, -18, 52, 38, 4);
  ctx.fill();
  ctx.fillStyle = seed % 2 ? PALETTE.roofTeal : PALETTE.roofPlum;
  roundRect(ctx, -30, -24, 60, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#4a3128';
  roundRect(ctx, 8, 0, 12, 20, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 205, 120, 0.9)';
  roundRect(ctx, -18, -4, 11, 10, 2);
  ctx.fill();
  drawGlow(ctx, -12, 1, 20, '255, 196, 104', 0.28);
  ctx.restore();
}

function drawAwning(ctx, p) {
  const { x, y, rot = 0 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 38, 20, 0.2);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#5b4134';
  ctx.fillRect(-34, -16, 4, 34);
  ctx.fillRect(30, -16, 4, 34);
  const stripes = ['#e8785a', '#f6ecd8'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = stripes[i % 2];
    roundRect(ctx, -38 + i * 9.5, -22, 9.6, 13, 3);
    ctx.fill();
  }
  // wares
  ctx.fillStyle = '#f6c66b';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-22 + i * 14, 8, 4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawCrates(ctx, p) {
  const { x, y, rot = 0 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 22, 15, 0.22);
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (const [ox, oy, s] of [[-12, 2, 20], [8, -4, 18], [2, 10, 15]]) {
    ctx.fillStyle = '#9a6f4a';
    roundRect(ctx, ox - s / 2, oy - s / 2, s, s, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 38, 26, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(ox - s / 2 + 1, oy - s / 2 + 1, s - 2, s - 2);
    ctx.beginPath();
    ctx.moveTo(ox - s / 2, oy - s / 2);
    ctx.lineTo(ox + s / 2, oy + s / 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLantern(ctx, p, time) {
  const { x, y } = p;
  ctx.save();
  groundShadow(ctx, x, y, 8, 6, 0.25);
  ctx.translate(x, y);
  ctx.strokeStyle = '#3c2c26';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -28);
  ctx.stroke();
  const flick = 0.85 + 0.15 * Math.sin(time * 5 + x * 0.05);
  ctx.fillStyle = '#ffd98a';
  roundRect(ctx, -6, -38, 12, 14, 4);
  ctx.fill();
  drawGlow(ctx, 0, -31, 38 * flick, '255, 196, 108', 0.42);
  ctx.restore();
}

function drawSignpost(ctx, p) {
  const { x, y, rot = 0 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 10, 7, 0.22);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#5b4134';
  ctx.fillRect(-2.5, -32, 5, 34);
  ctx.fillStyle = '#d9b88b';
  ctx.beginPath();
  ctx.moveTo(-20, -36);
  ctx.lineTo(18, -36);
  ctx.lineTo(26, -30);
  ctx.lineTo(18, -24);
  ctx.lineTo(-20, -24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(80, 52, 36, 0.55)';
  ctx.fillRect(-14, -32, 24, 2.5);
  ctx.fillRect(-14, -28, 16, 2.5);
  ctx.restore();
}

// ---------------------------------------------------------------- nature

function drawTree(ctx, p, time) {
  const { x, y, kind, scale = 1, seed = 0 } = p;
  const sway = Math.sin(time * 1.1 + seed) * 0.025;
  ctx.save();
  groundShadow(ctx, x, y, 24 * scale, 14 * scale, 0.24);
  ctx.translate(x, y);
  ctx.rotate(sway);
  if (kind === 'palm') {
    ctx.strokeStyle = '#6b4a36';
    ctx.lineWidth = 5 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(8 * scale, -22 * scale, 3 * scale, -44 * scale);
    ctx.stroke();
    const tx = 3 * scale;
    const ty = -44 * scale;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.3;
      ctx.strokeStyle = i % 2 ? '#5f9d6b' : '#7bb27a';
      ctx.lineWidth = 4.2 * scale;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * 22 * scale, ty + Math.sin(a) * 22 * scale - 5, tx + Math.cos(a) * 38 * scale, ty + Math.sin(a) * 30 * scale + 5);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6238';
    ctx.beginPath();
    ctx.arc(tx - 4 * scale, ty + 7 * scale, 3.2 * scale, 0, TAU);
    ctx.fill();
  } else if (kind === 'pine') {
    ctx.fillStyle = '#5b4134';
    ctx.fillRect(-3 * scale, -18 * scale, 6 * scale, 24 * scale);
    for (let i = 0; i < 3; i++) {
      const w = (26 - i * 5) * scale;
      const yy = -16 * scale - i * 16 * scale;
      ctx.fillStyle = i === 0 ? '#3f7158' : i === 1 ? '#4a8062' : '#5d9470';
      ctx.beginPath();
      ctx.moveTo(0, yy - 24 * scale);
      ctx.lineTo(-w, yy);
      ctx.lineTo(w, yy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(246, 236, 216, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, yy - 24 * scale);
      ctx.lineTo(-w * 0.35, yy);
      ctx.lineTo(0, yy);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#5b4134';
    ctx.fillRect(-3.5 * scale, -18 * scale, 7 * scale, 24 * scale);
    const blobs = [[0, -34, 22], [-15, -24, 15], [15, -25, 16], [4, -48, 15]];
    for (let i = 0; i < blobs.length; i++) {
      const [bx, by, r] = blobs[i];
      ctx.fillStyle = i === 0 ? '#4f7d5e' : i === 3 ? '#6d9a70' : '#5c8c68';
      ctx.beginPath();
      ctx.arc(bx * scale, by * scale, r * scale, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(246, 226, 170, 0.22)';
    ctx.beginPath();
    ctx.arc(4 * scale, -49 * scale, 9 * scale, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, p) {
  const { x, y, scale = 1 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 15 * scale, 9 * scale, 0.24);
  ctx.translate(x, y);
  ctx.fillStyle = '#8f8880';
  ctx.beginPath();
  ctx.moveTo(-14 * scale, 4 * scale);
  ctx.lineTo(-8 * scale, -11 * scale);
  ctx.lineTo(4 * scale, -14 * scale);
  ctx.lineTo(14 * scale, -3 * scale);
  ctx.lineTo(10 * scale, 6 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(246, 236, 216, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-8 * scale, -11 * scale);
  ctx.lineTo(4 * scale, -14 * scale);
  ctx.lineTo(1 * scale, -6 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, p) {
  const { x, y, scale = 1, seed = 0 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 15 * scale, 8 * scale, 0.2);
  ctx.translate(x, y);
  const r = mulberry32(seed | 0 || 7);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#5f9265' : '#74a473';
    ctx.beginPath();
    ctx.arc((r() - 0.5) * 20 * scale, -6 * scale + (r() - 0.5) * 8 * scale, (8 + r() * 5) * scale, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawFlowers(ctx, p) {
  const { x, y, scale = 1, seed = 0 } = p;
  const r = mulberry32(seed | 0 || 3);
  const cols = ['#f6c66b', '#f08e7a', '#f6ecd8', '#e0a9d0'];
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 7; i++) {
    const fx = (r() - 0.5) * 34 * scale;
    const fy = (r() - 0.5) * 22 * scale;
    ctx.fillStyle = 'rgba(79, 125, 94, 0.7)';
    ctx.fillRect(fx - 1, fy, 1.6, 6 * scale);
    ctx.fillStyle = cols[(i + seed) % cols.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 2.6 * scale, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawTuft(ctx, p, time) {
  const { x, y, scale = 1 } = p;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#7ba36c';
  ctx.lineWidth = 1.6 * scale;
  ctx.lineCap = 'round';
  const lean = Math.sin(time * 1.8 + x * 0.01) * 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 3 * scale, 0);
    ctx.quadraticCurveTo(i * 4 * scale + lean, -9 * scale, i * 5 * scale + lean * 1.5, -15 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStone(ctx, p, time) {
  const { x, y, scale = 1 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 15 * scale, 8 * scale, 0.26);
  ctx.translate(x, y);
  ctx.fillStyle = '#8e8a94';
  ctx.beginPath();
  ctx.moveTo(-11 * scale, 4 * scale);
  ctx.lineTo(-9 * scale, -34 * scale);
  ctx.lineTo(-2 * scale, -42 * scale);
  ctx.lineTo(8 * scale, -36 * scale);
  ctx.lineTo(11 * scale, 4 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(246, 236, 216, 0.22)';
  ctx.beginPath();
  ctx.moveTo(-9 * scale, -34 * scale);
  ctx.lineTo(-2 * scale, -42 * scale);
  ctx.lineTo(-3 * scale, -8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(127, 227, 223, ${0.5 + 0.25 * Math.sin(time * 2 + x)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-3 * scale, -28 * scale);
  ctx.lineTo(4 * scale, -22 * scale);
  ctx.lineTo(-2 * scale, -16 * scale);
  ctx.stroke();
  ctx.restore();
}

function drawMoonstone(ctx, p, time) {
  const { x, y, scale = 1 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 14 * scale, 9 * scale, 0.2);
  ctx.translate(x, y);
  drawGlow(ctx, 0, -16 * scale, 42 * scale, '127, 227, 223', 0.36 + 0.1 * Math.sin(time * 1.7 + x));
  ctx.fillStyle = '#a8efe8';
  ctx.beginPath();
  ctx.moveTo(0, -36 * scale);
  ctx.lineTo(11 * scale, -14 * scale);
  ctx.lineTo(4 * scale, 4 * scale);
  ctx.lineTo(-6 * scale, 3 * scale);
  ctx.lineTo(-11 * scale, -14 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.moveTo(0, -36 * scale);
  ctx.lineTo(4 * scale, -14 * scale);
  ctx.lineTo(0, -6 * scale);
  ctx.lineTo(-3 * scale, -14 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- landmarks

function drawWreck(ctx, p, time) {
  const { x, y, rot = -0.4 } = p;
  ctx.save();
  groundShadow(ctx, x, y, 72, 34, 0.28);
  ctx.translate(x, y);
  ctx.rotate(rot);
  // hull
  ctx.fillStyle = '#5d4334';
  ctx.beginPath();
  ctx.moveTo(-70, 0);
  ctx.quadraticCurveTo(-40, -28, 20, -22);
  ctx.quadraticCurveTo(66, -16, 76, 0);
  ctx.quadraticCurveTo(46, 22, -6, 22);
  ctx.quadraticCurveTo(-48, 20, -70, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a2a22';
  ctx.lineWidth = 4;
  ctx.stroke();
  // ribs / deck
  ctx.strokeStyle = 'rgba(214, 178, 132, 0.55)';
  ctx.lineWidth = 2.5;
  for (let i = -40; i < 50; i += 15) {
    ctx.beginPath();
    ctx.moveTo(i, -18);
    ctx.quadraticCurveTo(i + 4, 0, i, 18);
    ctx.stroke();
  }
  // broken mast and tattered sail
  ctx.strokeStyle = '#3f2c23';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, -4);
  ctx.lineTo(16, -74);
  ctx.stroke();
  const flap = Math.sin(time * 2.2) * 4;
  ctx.fillStyle = 'rgba(232, 220, 196, 0.85)';
  ctx.beginPath();
  ctx.moveTo(14, -66);
  ctx.quadraticCurveTo(44 + flap, -52, 42, -30);
  ctx.quadraticCurveTo(34 + flap, -38, 26, -34);
  ctx.quadraticCurveTo(22, -44, 10, -40);
  ctx.closePath();
  ctx.fill();
  // lantern
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(-42, -6, 4, 0, TAU);
  ctx.fill();
  drawGlow(ctx, -42, -6, 32, '255, 196, 108', 0.36);
  ctx.restore();
}

function drawRuin(ctx, p, time) {
  const { x, y } = p;
  ctx.save();
  groundShadow(ctx, x, y, 54, 34, 0.26);
  ctx.translate(x, y);
  // broken observatory ring
  ctx.strokeStyle = '#9a928a';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, -12, 40, Math.PI * 0.12, Math.PI * 0.92);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246, 236, 216, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -12, 46, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
  // dome fragment
  ctx.fillStyle = '#77717b';
  ctx.beginPath();
  ctx.arc(-4, -16, 30, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 198, 108, 0.85)';
  roundRect(ctx, -8, -26, 14, 20, 6);
  ctx.fill();
  drawGlow(ctx, 0, -18, 42, '255, 196, 104', 0.3 + 0.08 * Math.sin(time * 1.4));
  // fallen column
  ctx.fillStyle = '#a8a199';
  for (let i = 0; i < 3; i++) ctx.fillRect(34 + i * 14, 18 - i * 3, 12, 9);
  ctx.restore();
}

// ---------------------------------------------------------------- markers

function drawStake(ctx, p) {
  const { x, y } = p;
  ctx.save();
  groundShadow(ctx, x, y, 7, 4, 0.24);
  ctx.translate(x, y);
  ctx.fillStyle = '#6a4c39';
  ctx.fillRect(-2, -18, 4, 20);
  ctx.fillStyle = '#ffcf7a';
  ctx.beginPath();
  ctx.moveTo(2, -18);
  ctx.lineTo(16, -14);
  ctx.lineTo(2, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 207, 122, 0.55)';
  ctx.beginPath();
  ctx.arc(0, -19, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawBuoy(ctx, p, time) {
  const { x, y, phase = 0 } = p;
  const bob = Math.sin(time * 1.8 + phase) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(200, 245, 240, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 20, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8785a';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f6ecd8';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, TAU);
  ctx.fill();
  const blink = 0.55 + 0.45 * Math.sin(time * 2.6 + phase);
  ctx.fillStyle = `rgba(127, 227, 223, ${0.7 + blink * 0.3})`;
  ctx.beginPath();
  ctx.arc(0, -11, 3.2, 0, TAU);
  ctx.fill();
  drawGlow(ctx, 0, -11, 24, '127, 227, 223', 0.24 + blink * 0.22);
  ctx.restore();
}

function drawPier(ctx, p) {
  const { x, y, ax, ay } = p;
  const dx = ax - x;
  const dy = ay - y;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const nx = -dy / len;
  const ny = dx / len;
  ctx.save();
  // shadow
  ctx.strokeStyle = 'rgba(8, 22, 38, 0.28)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 8);
  ctx.lineTo(ax + 6, ay + 8);
  ctx.stroke();
  // planks
  ctx.strokeStyle = '#8a674d';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.strokeStyle = '#b58b62';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60, 38, 26, 0.45)';
  ctx.lineWidth = 2;
  const n = Math.floor(len / 14);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const px = x + dx * t;
    const py = y + dy * t;
    ctx.beginPath();
    ctx.moveTo(px - nx * 10, py - ny * 10);
    ctx.lineTo(px + nx * 10, py + ny * 10);
    ctx.stroke();
  }
  // posts
  ctx.fillStyle = '#4f382c';
  for (let i = 0; i <= n; i += Math.max(1, Math.floor(n / 4))) {
    const t = i / n;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + dx * t + nx * 11 * side, y + dy * t + ny * 11 * side, 3.2, 0, TAU);
      ctx.fill();
    }
  }
  // end lantern
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(ax, ay, 4.5, 0, TAU);
  ctx.fill();
  drawGlow(ctx, ax, ay, 30, '255, 196, 108', 0.34);
  ctx.restore();
}

// ---------------------------------------------------------------- lighthouse

export function drawLighthouse(ctx, lh, lit, time, fresh = false) {
  const big = !!lh.big;
  const s = big ? 1.22 : 1;
  const x = lh.x;
  const y = lh.y;
  ctx.save();
  // rock base
  ctx.save();
  groundShadow(ctx, x, y, 40 * s, 24 * s, 0.28);
  ctx.fillStyle = '#7f7a75';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 42 * s, 22 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#98918a';
  ctx.beginPath();
  ctx.ellipse(x - 4, y + 2, 34 * s, 17 * s, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // light beam (behind tower)
  const beamAngle = (lh.beam || 0.5) + time * (lit ? 0.55 : 0.06);
  if (lit) {
    ctx.save();
    ctx.translate(x, y - 86 * s);
    ctx.rotate(beamAngle);
    for (const side of [0, Math.PI]) {
      ctx.save();
      ctx.rotate(side);
      const grd = ctx.createLinearGradient(0, 0, 430 * s, 0);
      grd.addColorStop(0, 'rgba(255, 233, 170, 0.5)');
      grd.addColorStop(0.35, 'rgba(255, 220, 140, 0.18)');
      grd.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(430 * s, -74 * s);
      ctx.lineTo(430 * s, 74 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    drawGlow(ctx, x, y - 86 * s, 150 * s, '255, 214, 132', fresh ? 0.62 : 0.42);
  }

  // tower body
  ctx.beginPath();
  ctx.moveTo(x - 24 * s, y + 4);
  ctx.lineTo(x - 15 * s, y - 70 * s);
  ctx.lineTo(x + 15 * s, y - 70 * s);
  ctx.lineTo(x + 24 * s, y + 4);
  ctx.closePath();
  const tg = ctx.createLinearGradient(x - 24 * s, 0, x + 24 * s, 0);
  tg.addColorStop(0, lit ? '#f2e3c4' : '#a8a29a');
  tg.addColorStop(0.5, lit ? '#fff4dc' : '#c1bbb0');
  tg.addColorStop(1, lit ? '#c9b28f' : '#807c78');
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 48, 40, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // coral bands
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 24 * s, y + 4);
  ctx.lineTo(x - 15 * s, y - 70 * s);
  ctx.lineTo(x + 15 * s, y - 70 * s);
  ctx.lineTo(x + 24 * s, y + 4);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = lit ? PALETTE.roofCoral : '#7d6662';
  ctx.fillRect(x - 30 * s, y - 52 * s, 60 * s, 12 * s);
  ctx.fillRect(x - 30 * s, y - 26 * s, 60 * s, 10 * s);
  ctx.restore();
  // door
  ctx.fillStyle = '#4a3128';
  roundRect(ctx, x - 6 * s, y - 16 * s, 12 * s, 18 * s, 4 * s);
  ctx.fill();
  // gallery deck
  ctx.fillStyle = '#5b463b';
  roundRect(ctx, x - 22 * s, y - 78 * s, 44 * s, 9 * s, 3 * s);
  ctx.fill();
  // lamp room
  ctx.fillStyle = lit ? 'rgba(255, 226, 146, 0.98)' : 'rgba(70, 86, 96, 0.9)';
  roundRect(ctx, x - 14 * s, y - 104 * s, 28 * s, 27 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = '#3d2f2a';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 14 * s, y - 104 * s, 28 * s, 27 * s, 5 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 5 * s, y - 103 * s);
  ctx.lineTo(x - 5 * s, y - 78 * s);
  ctx.moveTo(x + 5 * s, y - 103 * s);
  ctx.lineTo(x + 5 * s, y - 78 * s);
  ctx.stroke();
  // roof cap
  ctx.fillStyle = lit ? PALETTE.roofPlum : '#554b58';
  ctx.beginPath();
  ctx.moveTo(x - 19 * s, y - 102 * s);
  ctx.lineTo(x, y - 124 * s);
  ctx.lineTo(x + 19 * s, y - 102 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(x, y - 126 * s, 3.4 * s, 0, TAU);
  ctx.fill();

  // state badge above
  if (!lit) {
    const pulse = 0.55 + 0.45 * Math.sin(time * 3.1 + x * 0.01);
    drawGlow(ctx, x, y - 142 * s, 46 * s, '255, 178, 92', 0.28 + pulse * 0.24);
    ctx.fillStyle = `rgba(28, 20, 18, 0.82)`;
    roundRect(ctx, x - 22 * s, y - 156 * s, 44 * s, 26 * s, 9 * s);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 178, 92, ${0.6 + pulse * 0.35})`;
    ctx.lineWidth = 2;
    roundRect(ctx, x - 22 * s, y - 156 * s, 44 * s, 26 * s, 9 * s);
    ctx.stroke();
    // little oil can
    ctx.fillStyle = '#ffb347';
    roundRect(ctx, x - 7 * s, y - 149 * s, 13 * s, 13 * s, 3);
    ctx.fill();
    ctx.fillStyle = '#5b4134';
    ctx.fillRect(x, y - 153 * s, 5, 5);
  } else {
    const spark = fresh ? 1 : 0.55 + 0.2 * Math.sin(time * 2 + x);
    drawGlow(ctx, x, y - 92 * s, 92 * s, '255, 220, 140', 0.28 * spark);
    // tiny sparkles
    for (let i = 0; i < 3; i++) {
      const a = time * 0.8 + i * 2.1 + x;
      ctx.fillStyle = `rgba(255, 240, 190, ${0.5 + 0.4 * Math.sin(time * 3 + i)})`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * (26 + i * 6) * s, y - 94 * s + Math.sin(a * 1.3) * 18 * s, 2.2, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- pickups

export function drawOilCan(ctx, o, time) {
  const bob = Math.sin(time * 2 + o.x) * 2.5;
  ctx.save();
  const y = o.y + bob;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4 + o.index);
  drawGlow(ctx, o.x, y - 6, 34, '255, 178, 71', 0.32 + pulse * 0.2);
  ctx.fillStyle = '#ffb347';
  roundRect(ctx, o.x - 10, y - 20, 20, 22, 5);
  ctx.fill();
  ctx.strokeStyle = '#8a5a22';
  ctx.lineWidth = 2;
  roundRect(ctx, o.x - 10, y - 20, 20, 22, 5);
  ctx.stroke();
  ctx.fillStyle = '#5b4134';
  roundRect(ctx, o.x + 2, y - 26, 6, 7, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(o.x - 4, y - 20);
  ctx.lineTo(o.x - 4, y - 26);
  ctx.lineTo(o.x + 2, y - 26);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 245, 210, 0.9)';
  ctx.beginPath();
  ctx.moveTo(o.x - 1, y - 17);
  ctx.lineTo(o.x + 4, y - 14);
  ctx.lineTo(o.x - 1, y - 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawShell(ctx, s, time) {
  const cols = [['#f8e3c4', '#e8a87c'], ['#f9c9b6', '#e8785a'], ['#c9f1ea', '#3fc3b4']];
  const [c1, c2] = cols[s.kind % cols.length];
  const bob = Math.sin(time * 2.2 + s.index) * 1.6;
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  drawGlow(ctx, 0, -2, 16, '255, 236, 200', 0.26 + 0.12 * Math.sin(time * 3 + s.index));
  ctx.rotate(Math.sin(time * 0.8 + s.index) * 0.25 - 0.3);
  ctx.fillStyle = c1;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = c2;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.9 + (i / 4) * Math.PI * 0.8;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 9, Math.sin(a) * 9);
    ctx.stroke();
  }
  ctx.fillStyle = c2;
  ctx.beginPath();
  ctx.arc(-5, 4, 2.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- characters

export function drawCourier(ctx, p, time) {
  const x = p.x;
  const y = p.y;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 2.4 : Math.sin(time * 1.7) * 0.8;
  const swing = Math.sin(p.walkPhase + 0.6) * (p.moving ? 1 : 0.25);
  const SC = 1.32;
  ctx.save();
  // shadow + optional wading ripple
  ctx.fillStyle = 'rgba(8, 22, 38, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 11, 17 * SC, 8 * SC, 0, 0, TAU);
  ctx.fill();
  if (p.wading) {
    ctx.strokeStyle = 'rgba(220, 250, 245, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 22 * SC + Math.sin(time * 5) * 4, 10 * SC, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.translate(x, y - bob);
  ctx.scale(SC, SC);

  // lantern glow on the ground first
  const lx = Math.cos(p.facing + 0.7) * 16;
  const ly = Math.sin(p.facing + 0.7) * 10 - 8;
  drawGlow(ctx, lx, ly, 40 + 4 * Math.sin(time * 6), '255, 200, 112', 0.4);

  // cloak (points toward facing)
  ctx.save();
  ctx.rotate(p.facing);
  // boots
  ctx.fillStyle = '#3c2c26';
  ctx.beginPath();
  ctx.ellipse(-2 + swing * 4, -7, 4.5, 6.5, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-2 - swing * 4, 7, 4.5, 6.5, 0, 0, TAU);
  ctx.fill();
  // cloak body
  const cg = ctx.createLinearGradient(-12, -10, 14, 10);
  cg.addColorStop(0, '#2c6f76');
  cg.addColorStop(1, '#1b4e5b');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.quadraticCurveTo(4, -14, -10, -12);
  ctx.quadraticCurveTo(-16, 0, -10, 12);
  ctx.quadraticCurveTo(4, 14, 12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.75)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-6, -10);
  ctx.quadraticCurveTo(-9, 0, -6, 10);
  ctx.stroke();
  // hood / head
  ctx.fillStyle = '#f1cfab';
  ctx.beginPath();
  ctx.arc(4, 0, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d96a52';
  ctx.beginPath();
  ctx.arc(1, 0, 9.5, Math.PI * 0.45, Math.PI * 1.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 236, 205, 0.75)';
  ctx.beginPath();
  ctx.arc(1, -2, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // lantern in hand (world oriented)
  const hx = Math.cos(p.facing + 0.7) * 15;
  const hy = Math.sin(p.facing + 0.7) * 10 - 10 + swing * 1.5;
  ctx.strokeStyle = '#3c2c26';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  roundRect(ctx, hx - 4.5, hy - 2, 9, 11, 3);
  ctx.fill();
  ctx.strokeStyle = '#5b4134';
  ctx.lineWidth = 1.6;
  roundRect(ctx, hx - 4.5, hy - 2, 9, 11, 3);
  ctx.stroke();
  ctx.restore();

  // facing chevron
  ctx.save();
  ctx.translate(x + Math.cos(p.facing) * 34, y + Math.sin(p.facing) * 28);
  ctx.rotate(p.facing);
  ctx.fillStyle = 'rgba(246, 198, 107, 0.55)';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSkiff(ctx, boat, time, opt = {}) {
  const x = boat.x;
  const y = boat.y;
  const bob = Math.sin(time * 2.1 + 0.4) * 1.8;
  const SC = 1.18;
  ctx.save();
  // water shadow / ripple
  ctx.fillStyle = 'rgba(8, 30, 48, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 10 + bob, 38 * SC, 17 * SC, boat.facing, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 250, 245, 0.35)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(x, y + 5, 44 * SC + Math.sin(time * 2.4) * 5, 24 * SC, boat.facing, 0, TAU);
  ctx.stroke();
  ctx.translate(x, y - bob);
  ctx.scale(SC, SC);
  ctx.rotate(boat.facing);
  // crescent hull
  const hg = ctx.createLinearGradient(-34, -16, 34, 16);
  hg.addColorStop(0, '#f6ecd8');
  hg.addColorStop(0.55, '#ead9b8');
  hg.addColorStop(1, '#b98a5e');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-32, -4);
  ctx.quadraticCurveTo(-18, -20, 10, -15);
  ctx.quadraticCurveTo(32, -10, 40, 0);
  ctx.quadraticCurveTo(32, 10, 10, 15);
  ctx.quadraticCurveTo(-18, 20, -32, 4);
  ctx.quadraticCurveTo(-18, 0, -32, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3f7f86';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(63, 127, 134, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(24, 0);
  ctx.stroke();
  // crescent moon prow emblem
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(26, 0, 5, Math.PI * 0.35, Math.PI * 1.65);
  ctx.arc(29, 0, 5, Math.PI * 1.65, Math.PI * 0.35, true);
  ctx.closePath();
  ctx.fill();
  // mast + sail
  ctx.strokeStyle = '#5b4134';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(-2, -44);
  ctx.stroke();
  const bill = Math.sin(time * 3) * 3;
  ctx.fillStyle = 'rgba(246, 236, 216, 0.92)';
  ctx.beginPath();
  ctx.moveTo(-2, -42);
  ctx.quadraticCurveTo(-22 + bill, -30, -20, -8);
  ctx.quadraticCurveTo(-10, -14, -2, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(63, 127, 134, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#e8785a';
  ctx.beginPath();
  ctx.moveTo(-2, -44);
  ctx.lineTo(-12, -40);
  ctx.lineTo(-2, -35);
  ctx.closePath();
  ctx.fill();
  // bow lantern
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(30, 0, 4.5, 0, TAU);
  ctx.fill();
  drawGlow(ctx, 30, 0, 32, '255, 205, 120', 0.4);
  ctx.restore();
  if (opt.wake !== false) {
    // gentle V wake behind moving skiff
    const back = Math.atan2(boat.vy || Math.sin(boat.facing), boat.vx || Math.cos(boat.facing));
    ctx.save();
    ctx.strokeStyle = 'rgba(230, 250, 246, 0.34)';
    ctx.lineWidth = 2;
    for (const side of [-0.42, 0.42]) {
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(back) * 26, y - Math.sin(back) * 26);
      ctx.quadraticCurveTo(
        x - Math.cos(back) * 62 + Math.cos(back + Math.PI / 2) * side * 30,
        y - Math.sin(back) * 62 + Math.sin(back + Math.PI / 2) * side * 30,
        x - Math.cos(back) * 96 + Math.cos(back + Math.PI / 2) * side * 62,
        y - Math.sin(back) * 96 + Math.sin(back + Math.PI / 2) * side * 62,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- dispatcher

const HANDLERS = {
  house: drawHouse,
  mill: drawMill,
  clock: drawClock,
  shed: drawShed,
  awning: drawAwning,
  crates: drawCrates,
  lantern: drawLantern,
  signpost: drawSignpost,
  palm: drawTree,
  pine: drawTree,
  round: drawTree,
  rock: drawRock,
  bush: drawBush,
  flowers: drawFlowers,
  tuft: drawTuft,
  stone: drawStone,
  moonstone: drawMoonstone,
  wreck: drawWreck,
  ruin: drawRuin,
  stake: drawStake,
  buoy: drawBuoy,
  pier: drawPier,
};

export function drawProp(ctx, p, time) {
  const fn = HANDLERS[p.kind];
  if (fn) fn(ctx, p, time);
}
