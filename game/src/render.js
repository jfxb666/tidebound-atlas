// The world painter. Draws the tide-driven archipelago around the camera:
// painted terrain, shoreline foam, charted routes, y-sorted landmarks & props,
// lighthouses with sweeping beams, oil cans, shells, the courier and the skiff.

import { WORLD, TIDE, PALETTE, REGIONS, LANDMARKS } from './config.js';
import { clamp, smoothstep, TAU, distToPolyline } from './util.js';
import {
  drawProp, drawLighthouse, drawOilCan, drawShell, drawCourier, drawSkiff, drawGlow,
} from './sprites.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const ROUTE_LOW = { rgb: '255, 207, 122', stroke: 'rgba(255, 214, 140, 0.96)', dim: 'rgba(255, 214, 140, 0.28)' };
const ROUTE_HIGH = { rgb: '127, 227, 223', stroke: 'rgba(160, 240, 234, 0.96)', dim: 'rgba(160, 240, 234, 0.3)' };

function routeExposure(terrain, route, sea) {
  let dry = 0;
  let wet = 0;
  let deep = 0;
  for (const p of route.pts) {
    const d = sea - terrain.elevAt(p.x, p.y);
    if (d <= TIDE.wade) dry++;
    if (d >= TIDE.draft) deep++;
    if (d <= TIDE.wade) wet++;
  }
  const n = route.pts.length || 1;
  return { walk: dry / n, sail: deep / n, walkable: dry / n > 0.72, sailable: deep / n > 0.82 };
}

function drawChevrons(ctx, pts, color, exposed, time, view) {
  if (!exposed) return;
  const total = pts.length;
  if (total < 4) return;
  const step = 12;
  for (let i = step; i < total - 2; i += step) {
    const p = pts[i];
    const q = pts[Math.min(total - 1, i + 2)];
    if (p.x < view.x0 - 40 || p.x > view.x1 + 40 || p.y < view.y0 - 40 || p.y > view.y1 + 40) continue;
    const a = Math.atan2(q.y - p.y, q.x - p.x);
    const pulse = 0.45 + 0.4 * Math.sin(time * 2.2 - i * 0.35);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(a);
    ctx.strokeStyle = `rgba(${color}, ${pulse})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(2, 0);
    ctx.lineTo(-6, 6);
    ctx.stroke();
    ctx.restore();
  }
}

function drawRoute(ctx, route, kind, exposure, time, view) {
  const style = kind === 'low' ? ROUTE_LOW : ROUTE_HIGH;
  const active = kind === 'low' ? exposure.walkable : exposure.sailable;
  const pts = route.pts;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // soft chart glow under the line
  ctx.strokeStyle = `rgba(${style.rgb}, ${active ? 0.2 : 0.08})`;
  ctx.lineWidth = active ? 15 : 9;
  ctx.beginPath();
  let started = false;
  for (const p of pts) {
    if (!started) { ctx.moveTo(p.x, p.y); started = true; }
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // dashed centre line
  ctx.setLineDash(kind === 'low' ? [15, 11] : [4, 12]);
  ctx.lineDashOffset = -time * (kind === 'low' ? 16 : 22);
  ctx.strokeStyle = active ? style.stroke : style.dim;
  ctx.lineWidth = kind === 'low' ? 3.2 : 3.6;
  ctx.beginPath();
  started = false;
  for (const p of pts) {
    if (!started) { ctx.moveTo(p.x, p.y); started = true; }
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  drawChevrons(ctx, pts, style.rgb, active, time, view);

  // route name ribbon at the middle of the visible stretch
  let mid = null;
  for (let i = Math.floor(pts.length * 0.32); i < pts.length * 0.68; i++) {
    const p = pts[i];
    if (p.x > view.x0 + 240 && p.x < view.x1 - 240 && p.y > view.y0 + 195 && p.y < view.y1 - 175) { mid = p; break; }
  }
  if (mid) {
    const zh = route.name;
    const en = route.en;
    ctx.font = '600 12px "Microsoft YaHei", "PingFang SC", sans-serif';
    const w1 = ctx.measureText(zh).width;
    ctx.font = '600 9px Georgia, serif';
    const w2 = ctx.measureText(en).width;
    const w = Math.max(w1 + 24, w2 + 24);
    const h = 34;
    const x = mid.x - w / 2;
    const y = mid.y - h - 12;
    ctx.fillStyle = active ? 'rgba(10, 26, 42, 0.86)' : 'rgba(10, 26, 42, 0.55)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = `rgba(${style.rgb}, ${active ? 0.8 : 0.35})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = active ? '#fff2d4' : 'rgba(255, 242, 212, 0.55)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 12px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(zh, mid.x, y + 12);
    ctx.font = '600 8.5px Georgia, serif';
    ctx.fillStyle = `rgba(${style.rgb}, ${active ? 0.95 : 0.5})`;
    ctx.fillText(en, mid.x, y + 25);
  }
  ctx.restore();
}

function drawSeaTexture(ctx, terrain, sea, time, view) {
  const step = 78;
  const x0 = Math.floor(view.x0 / step) * step;
  const y0 = Math.floor(view.y0 / step) * step;
  ctx.save();
  ctx.lineCap = 'round';
  for (let y = y0; y < view.y1 + step; y += step) {
    for (let x = x0; x < view.x1 + step; x += step) {
      const ox = x + Math.sin(y * 0.013 + x * 0.007) * 20;
      const oy = y + Math.cos(x * 0.011) * 16;
      const depth = sea - terrain.elevAt(ox, oy);
      if (depth < 0.03) continue;
      const fade = smoothstep(0.03, 0.16, depth);
      const phase = time * 1.3 + ox * 0.021 + oy * 0.017;
      const len = 9 + Math.min(1, depth * 2.4) * 12;
      const ry = 2.2 + Math.min(1, depth * 1.8) * 1.6;
      ctx.strokeStyle = `rgba(214, 246, 240, ${(0.1 + 0.14 * fade) * (0.6 + 0.4 * Math.sin(phase))})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(ox + Math.sin(phase * 0.6) * 8, oy, len, ry, -0.22, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      if (depth < 0.1) {
        ctx.fillStyle = `rgba(255, 240, 200, ${0.16 * (1 - depth / 0.1) * (0.5 + 0.5 * Math.sin(phase * 1.6))})`;
        ctx.beginPath();
        ctx.arc(ox + 24, oy + 12, 1.7, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawShoreline(ctx, terrain, sea, view) {
  const segs = terrain.buildContours(sea);
  ctx.save();
  ctx.lineCap = 'round';
  const passes = [
    { width: 9, color: 'rgba(220, 250, 245, 0.16)' },
    { width: 2.4, color: 'rgba(240, 255, 252, 0.78)' },
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (let i = 0; i < segs.length; i += 4) {
      const ax = segs[i];
      const ay = segs[i + 1];
      if (ax < view.x0 - 20 || ax > view.x1 + 20 || ay < view.y0 - 20 || ay > view.y1 + 20) continue;
      ctx.moveTo(ax, ay);
      ctx.lineTo(segs[i + 2], segs[i + 3]);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawCloudShadows(ctx, time, view) {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const cx = ((time * 11 + i * 1500) % (WORLD.w + 900)) - 450;
    const cy = 420 + i * 760 + Math.sin(time * 0.05 + i) * 120;
    if (cx < view.x0 - 500 || cx > view.x1 + 500 || cy < view.y0 - 400 || cy > view.y1 + 400) continue;
    const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, 380);
    g.addColorStop(0, 'rgba(8, 26, 44, 0.13)');
    g.addColorStop(1, 'rgba(8, 26, 44, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 400, 250, 0.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawGulls(ctx, time, view) {
  ctx.save();
  ctx.strokeStyle = 'rgba(246, 236, 216, 0.7)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = ((time * (24 + i * 6) + i * 917) % (WORLD.w + 600)) - 300;
    const y = 260 + ((i * 613) % (WORLD.h - 520)) + Math.sin(time * 0.5 + i * 2) * 46;
    if (x < view.x0 - 30 || x > view.x1 + 30 || y < view.y0 - 30 || y > view.y1 + 30) continue;
    const flap = Math.sin(time * 5.2 + i * 1.7) * 4;
    const s = 7 + (i % 3) * 2;
    ctx.beginPath();
    ctx.moveTo(x - s, y - flap);
    ctx.quadraticCurveTo(x - s * 0.4, y - 4, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - 4, x + s, y - flap);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrail(ctx, trail) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  for (let i = 1; i < trail.length; i++) {
    const a = i / trail.length;
    const p = trail[i];
    const q = trail[i - 1];
    if (Math.hypot(p.x - q.x, p.y - q.y) > 80) continue;
    ctx.strokeStyle = p.mode === 'boat' ? `rgba(150, 232, 228, ${a * 0.38})` : `rgba(255, 208, 130, ${a * 0.4})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([2, 7]);
    ctx.beginPath();
    ctx.moveTo(q.x, q.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawParticles(ctx, particles) {
  ctx.save();
  for (const q of particles) {
    const t = clamp(q.life / q.max, 0, 1);
    if (q.kind === 'ring') {
      ctx.globalAlpha = t * 0.8;
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size * (1.6 - t * 0.8), 0, TAU);
      ctx.stroke();
    } else if (q.kind === 'sparkle') {
      ctx.globalAlpha = t;
      ctx.fillStyle = q.color;
      const s = q.size * (0.5 + t);
      ctx.beginPath();
      ctx.moveTo(q.x, q.y - s * 1.8);
      ctx.lineTo(q.x + s * 0.55, q.y - s * 0.55);
      ctx.lineTo(q.x + s * 1.8, q.y);
      ctx.lineTo(q.x + s * 0.55, q.y + s * 0.55);
      ctx.lineTo(q.x, q.y + s * 1.8);
      ctx.lineTo(q.x - s * 0.55, q.y + s * 0.55);
      ctx.lineTo(q.x - s * 1.8, q.y);
      ctx.lineTo(q.x - s * 0.55, q.y - s * 0.55);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.globalAlpha = t * 0.9;
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size * (0.4 + t * 0.7), 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawLandmarkLabels(ctx, view, time) {
  for (const lm of LANDMARKS) {
    if (lm.x < view.x0 + 150 || lm.x > view.x1 - 150 || lm.y < view.y0 + 250 || lm.y > view.y1 - 150) continue;
    const x = lm.x;
    let y = lm.y - 58;
    if (lm.id === 'shipwreck') y = lm.y - 96;
    if (lm.id === 'clock') y = lm.y - 76;
    if (lm.id === 'windmill') y = lm.y - 96;
    if (lm.id === 'mirrorpool') y = lm.y - 48;
    if (lm.id === 'observatory') y = lm.y - 84;
    if (lm.id === 'stones') y = lm.y - 64;
    ctx.save();
    ctx.font = '600 12px "Microsoft YaHei", "PingFang SC", sans-serif';
    const w1 = ctx.measureText(lm.name).width;
    ctx.font = '600 8.5px Georgia, serif';
    const w2 = ctx.measureText(lm.en).width;
    const w = Math.max(w1, w2) + 26;
    ctx.fillStyle = 'rgba(12, 28, 44, 0.8)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 18, w, 34, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 198, 107, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // little pointer
    ctx.fillStyle = 'rgba(12, 28, 44, 0.8)';
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 15);
    ctx.lineTo(x + 6, y + 15);
    ctx.lineTo(x, y + 24);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f6ecd8';
    ctx.font = '600 12px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(lm.name, x, y - 5);
    ctx.fillStyle = 'rgba(246, 198, 107, 0.9)';
    ctx.font = '600 8.5px Georgia, serif';
    ctx.fillText(lm.en, x, y + 8);
    ctx.restore();
  }
}

function drawLighthouseLabels(ctx, world, view, freshLight) {
  for (const lh of world.lighthouses) {
    if (lh.x < view.x0 + 170 || lh.x > view.x1 - 170 || lh.y < view.y0 + 330 || lh.y > view.y1 - 170) continue;
    const lit = world.state.lit[lh.index];
    const s = lh.big ? 1.22 : 1;
    const y = lh.y - (lit ? 150 : 176) * s;
    ctx.save();
    ctx.font = '600 13px "Microsoft YaHei", "PingFang SC", sans-serif';
    const w1 = ctx.measureText(lh.name).width;
    ctx.font = '600 9px Georgia, serif';
    const w2 = ctx.measureText(lh.en).width;
    const w = Math.max(w1, w2) + 34;
    ctx.fillStyle = lit ? 'rgba(24, 34, 40, 0.84)' : 'rgba(40, 26, 22, 0.84)';
    ctx.beginPath();
    ctx.roundRect(lh.x - w / 2, y - 20, w, 38, 10);
    ctx.fill();
    ctx.strokeStyle = lit ? 'rgba(255, 220, 140, 0.85)' : 'rgba(255, 178, 92, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // status dot
    ctx.fillStyle = lit ? '#ffd98a' : '#e8785a';
    ctx.beginPath();
    ctx.arc(lh.x - w / 2 + 12, y - 1, 4, 0, TAU);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff3da';
    ctx.font = '600 13px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(lh.name, lh.x + 6, y - 7);
    ctx.fillStyle = lit ? 'rgba(255, 220, 140, 0.95)' : 'rgba(255, 178, 92, 0.95)';
    ctx.font = '600 8.5px Georgia, serif';
    ctx.fillText(lit ? `${lh.en} · LIT${freshLight === lh.id ? ' ★' : ''}` : `${lh.en} · NEEDS OIL`, lh.x + 6, y + 8);
    ctx.restore();
  }
}

function drawRegionMarks(ctx, view) {
  for (const r of REGIONS) {
    if (r.x < view.x0 - 300 || r.x > view.x1 + 300 || r.y < view.y0 - 200 || r.y > view.y1 + 200) continue;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 700 34px Georgia, serif';
    ctx.fillStyle = 'rgba(246, 236, 216, 0.13)';
    ctx.fillText(r.en, r.x, r.y - 320);
    ctx.font = '600 20px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillStyle = 'rgba(246, 236, 216, 0.15)';
    ctx.fillText(r.name, r.x, r.y - 286);
    ctx.restore();
  }
}

export function createRenderer(canvas, terrain) {
  const ctx = canvas.getContext('2d');

  function drawScene(scene) {
    const { world, player, sea, time, camera, freshLight, atlasFocus } = scene;
    const zoom = camera.zoom || 1;
    const halfW = VIEW_W / 2 / zoom;
    const halfH = VIEW_H / 2 / zoom;
    const view = {
      x0: camera.x - halfW - 80,
      x1: camera.x + halfW + 80,
      y0: camera.y - halfH - 120,
      y1: camera.y + halfH + 120,
    };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.deepSea;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.translate(VIEW_W / 2, VIEW_H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y);

    // 1. painted terrain + drifting sea texture
    ctx.imageSmoothingEnabled = true;
    const painted = terrain.paintCanvas(sea, false);
    ctx.drawImage(painted, 0, 0, terrain.gx, terrain.gy, 0, 0, WORLD.w, WORLD.h);
    drawCloudShadows(ctx, time, view);
    drawSeaTexture(ctx, terrain, sea, time, view);
    drawShoreline(ctx, terrain, sea, view);
    drawRegionMarks(ctx, view);

    // 2. charted routes (low causeways amber, high lanes cyan)
    for (const r of world.lowRoutes) {
      drawRoute(ctx, r, 'low', routeExposure(terrain, r, sea), time, view);
    }
    for (const r of world.highRoutes) {
      drawRoute(ctx, r, 'high', routeExposure(terrain, r, sea), time, view);
    }

    // 3. travelled trail
    drawTrail(ctx, player.p.trail);

    // 4. y-sorted entities: props, lighthouses, pickups, courier, skiff
    const entities = [];
    for (const pr of world.props) {
      if (pr.x < view.x0 - 140 || pr.x > view.x1 + 140 || pr.y < view.y0 - 140 || pr.y > view.y1 + 180) {
        if (pr.kind !== 'pier') continue;
      }
      entities.push({ y0: pr.y0, kind: 'prop', data: pr });
    }
    for (const lh of world.lighthouses) {
      if (lh.x < view.x0 - 160 || lh.x > view.x1 + 160 || lh.y < view.y0 - 160 || lh.y > view.y1 + 160) continue;
      entities.push({ y0: lh.y + 8, kind: 'lighthouse', data: lh });
    }
    for (const o of world.oils) {
      if (o.taken) continue;
      if (o.x < view.x0 - 40 || o.x > view.x1 + 40 || o.y < view.y0 - 40 || o.y > view.y1 + 40) continue;
      entities.push({ y0: o.y, kind: 'oil', data: o });
    }
    for (const sh of world.shells) {
      if (sh.taken) continue;
      if (sh.x < view.x0 - 40 || sh.x > view.x1 + 40 || sh.y < view.y0 - 40 || sh.y > view.y1 + 40) continue;
      entities.push({ y0: sh.y, kind: 'shell', data: sh });
    }
    if (player.p.mode === 'walk') {
      entities.push({ y0: player.p.y, kind: 'courier', data: player.p });
      entities.push({ y0: player.boat.y + 2, kind: 'skiff', data: player.boat });
    } else {
      entities.push({ y0: player.boat.y + 2, kind: 'skiff', data: player.boat });
    }
    entities.sort((a, b) => a.y0 - b.y0);
    for (const e of entities) {
      if (e.kind === 'prop') drawProp(ctx, e.data, time);
      else if (e.kind === 'lighthouse') drawLighthouse(ctx, e.data, world.state.lit[e.data.index], time, freshLight === e.data.id);
      else if (e.kind === 'oil') drawOilCan(ctx, e.data, time);
      else if (e.kind === 'shell') drawShell(ctx, e.data, time);
      else if (e.kind === 'courier') drawCourier(ctx, e.data, time);
      else if (e.kind === 'skiff') drawSkiff(ctx, e.data, time, { wake: player.p.mode === 'boat' });
    }

    // 5. particles, gulls, named labels
    drawParticles(ctx, player.p.particles);
    drawGulls(ctx, time, view);
    drawLandmarkLabels(ctx, view, time);
    drawLighthouseLabels(ctx, world, view, freshLight);

    // 6. gentle dusk shading over the whole world
    const dusk = ctx.createLinearGradient(0, view.y0, 0, view.y1);
    dusk.addColorStop(0, 'rgba(16, 34, 64, 0.16)');
    dusk.addColorStop(0.55, 'rgba(16, 34, 64, 0)');
    dusk.addColorStop(1, 'rgba(255, 168, 96, 0.05)');
    ctx.fillStyle = dusk;
    ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);

    ctx.restore();

    // screen-space warm vignette
    const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
    vig.addColorStop(0, 'rgba(4, 12, 22, 0)');
    vig.addColorStop(1, 'rgba(4, 12, 22, 0.46)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  return { drawScene, ctx };
}
