// The chart table: objective ledger, tide/moon dial, archipelago minimap, the
// full-screen atlas overlay, control legend, prompts, toasts, title and ending cards.
// All panels are painted in logical 1280x720 space on top of the world painter.

import { WORLD, TIDE, PALETTE, REGIONS, LANDMARKS, LIGHTHOUSES, LOW_ROUTES, HIGH_ROUTES, SHELLS } from './config.js';
import { clamp, clamp01, formatTime, TAU } from './util.js';
import { tideLabel } from './terrain.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const SERIF = 'Georgia, "Times New Roman", "Microsoft YaHei", "PingFang SC", serif';
const CJK = '"Microsoft YaHei", "PingFang SC", "Microsoft YaHei UI", sans-serif';

// Moon dial geometry (also used by main.js for pointer dragging).
export const MOON = {
  panelX: 1140, panelY: 78, panelW: 118, panelH: 340,
  trackX: 1200, trackTop: 174, trackBottom: 368,
  hitX0: 1132, hitY0: 70, hitX1: 1262, hitY1: 448,
};

export function tideToY(t) {
  return MOON.trackBottom - clamp01(t) * (MOON.trackBottom - MOON.trackTop);
}

export function yToTide(y) {
  return clamp01((MOON.trackBottom - y) / (MOON.trackBottom - MOON.trackTop));
}

function panel(ctx, x, y, w, h, r = 14, fill = 'rgba(8, 22, 38, 0.84)', stroke = 'rgba(246, 198, 107, 0.34)', lw = 1.5) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, font, color, align = 'left', baseline = 'middle') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function iconCompass(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.8);
  ctx.lineTo(r * 0.28, 0);
  ctx.lineTo(0, r * 0.8);
  ctx.lineTo(-r * 0.28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function iconOil(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.roundRect(-7, -8, 14, 16, 4);
  ctx.fill();
  ctx.strokeStyle = '#7a4f1f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#5b4134';
  ctx.fillRect(1, -13, 5, 6);
  ctx.fillStyle = 'rgba(255, 246, 214, 0.9)';
  ctx.beginPath();
  ctx.moveTo(-1, -5);
  ctx.lineTo(4, -2);
  ctx.lineTo(-1, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function iconShell(ctx, x, y, s = 1, color = '#f6ecd8') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 120, 90, 0.95)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI * 0.85 + i * Math.PI * 0.4;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
    ctx.stroke();
  }
  ctx.restore();
}

function lighthouseIcon(ctx, x, y, lit, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (lit) {
    ctx.fillStyle = 'rgba(255, 214, 130, 0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffd98a' : '#e8785a';
  ctx.beginPath();
  ctx.arc(0, 0, lit ? 5.4 : 4.8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 22, 36, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (!lit) {
    ctx.strokeStyle = 'rgba(232, 120, 90, 0.85)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 8.4, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------ chart base

function buildChartBase(terrain) {
  const w = 180;
  const h = 120;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  const data = img.data;
  const elev = terrain.elev;
  const gx = terrain.gx;
  const gy = terrain.gy;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const wx = ((i + 0.5) / w) * WORLD.w;
      const wy = ((j + 0.5) / h) * WORLD.h;
      const gi = Math.min(gx - 1, Math.floor(wx / WORLD.cell));
      const gj = Math.min(gy - 1, Math.floor(wy / WORLD.cell));
      const e = elev[gj * gx + gi];
      let r, g, b;
      if (e < 0.60) {
        const d = clamp01((0.60 - e) / 0.4);
        r = 26 - d * 10;
        g = 68 - d * 28;
        b = 96 - d * 34;
        // faint contour ripple
        if (Math.abs(e - 0.52) < 0.007) { r += 18; g += 22; b += 20; }
      } else if (e < 0.68) {
        r = 208; g = 181; b = 133;
      } else if (e < 0.79) {
        r = 176; g = 176; b = 118;
      } else if (e < 0.88) {
        r = 148; g = 164; b = 112;
      } else {
        r = 170; g = 160; b = 142;
      }
      // edge outline against water
      if (e >= 0.60) {
        const l = elev[gj * gx + Math.max(0, gi - 1)];
        const u = elev[Math.max(0, gj - 1) * gx + gi];
        if (l < 0.60 || u < 0.60) { r -= 34; g -= 28; b -= 20; }
      }
      const o = (j * w + i) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  return cv;
}

function mapPoint(rect, x, y) {
  return { x: rect.x + (x / WORLD.w) * rect.w, y: rect.y + (y / WORLD.h) * rect.h };
}

function drawChart(ctx, chartBase, terrain, world, rect, ui, detailed) {
  const { sea, tideT, player } = ui;
  ctx.save();
  // chart paper
  ctx.beginPath();
  ctx.roundRect(rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 8);
  ctx.fillStyle = '#0d263c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 5);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(chartBase, rect.x, rect.y, rect.w, rect.h);
  // subtle paper lattice
  ctx.strokeStyle = 'rgba(246, 236, 216, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const x = rect.x + (rect.w * i) / 6;
    ctx.beginPath(); ctx.moveTo(x, rect.y); ctx.lineTo(x, rect.y + rect.h); ctx.stroke();
  }
  for (let j = 1; j < 4; j++) {
    const y = rect.y + (rect.h * j) / 4;
    ctx.beginPath(); ctx.moveTo(rect.x, y); ctx.lineTo(rect.x + rect.w, y); ctx.stroke();
  }

  // routes on the chart
  const drawPath = (route, color, active, dash) => {
    ctx.save();
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.globalAlpha = active ? 1 : detailed ? 0.6 : 0.5;
    ctx.lineWidth = active ? (detailed ? 3 : 2.4) : 1.8;
    ctx.beginPath();
    route.pts.forEach((p, i) => {
      const q = mapPoint(rect, p.x, p.y);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.stroke();
    ctx.restore();
  };
  for (const r of world.lowRoutes) {
    let dry = 0;
    for (const p of r.pts) if (sea - terrain.elevAt(p.x, p.y) <= TIDE.wade) dry++;
    const active = dry / r.pts.length > 0.72;
    drawPath(r, active ? '#ffd27e' : 'rgba(255, 210, 126, 0.85)', active, [7, 5]);
  }
  for (const r of world.highRoutes) {
    let deep = 0;
    for (const p of r.pts) if (sea - terrain.elevAt(p.x, p.y) >= TIDE.draft) deep++;
    const active = deep / r.pts.length > 0.82;
    drawPath(r, active ? '#8ff0ea' : 'rgba(143, 240, 234, 0.85)', active, [2, 5]);
  }

  // points of interest
  for (let i = 0; i < world.shells.length; i++) {
    if (world.shells[i].taken) continue;
    const q = mapPoint(rect, world.shells[i].x, world.shells[i].y);
    ctx.fillStyle = 'rgba(255, 246, 224, 0.92)';
    ctx.beginPath();
    ctx.arc(q.x, q.y, detailed ? 2.6 : 1.9, 0, TAU);
    ctx.fill();
  }
  for (const o of world.oils) {
    if (o.taken) continue;
    const q = mapPoint(rect, o.x, o.y);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.roundRect(q.x - (detailed ? 3.4 : 2.6), q.y - (detailed ? 3.4 : 2.6), detailed ? 6.8 : 5.2, detailed ? 6.8 : 5.2, 2);
    ctx.fill();
  }
  for (const lh of world.lighthouses) {
    const q = mapPoint(rect, lh.x, lh.y);
    const lit = world.state.lit[lh.index];
    lighthouseIcon(ctx, q.x, q.y, lit, detailed ? 1.05 : 0.78);
    if (detailed) {
      ctx.font = `600 11px ${CJK}`;
      ctx.fillStyle = lit ? '#ffe6b0' : '#ffc58a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(lh.name, q.x, q.y + 11);
    }
  }
  if (detailed) {
    for (const lm of LANDMARKS) {
      const q = mapPoint(rect, lm.x, lm.y);
      const crowded = world.lighthouses.some((lh) => Math.hypot(lh.x - lm.x, lh.y - lm.y) < 200);
      if (!crowded) {
        ctx.font = `600 9.5px ${CJK}`;
        ctx.fillStyle = 'rgba(246, 236, 216, 0.9)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(lm.name, q.x, q.y - 6);
      }
      ctx.strokeStyle = 'rgba(246, 236, 216, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y - 4);
      ctx.lineTo(q.x + 4, q.y);
      ctx.lineTo(q.x, q.y + 4);
      ctx.lineTo(q.x - 4, q.y);
      ctx.closePath();
      ctx.stroke();
    }
    for (const r of REGIONS) {
      const q = mapPoint(rect, r.x, r.y);
      ctx.font = `italic 700 15px ${SERIF}`;
      ctx.fillStyle = 'rgba(16, 35, 59, 0.82)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.en, q.x, q.y + 32);
    }
  }

  // player marker and view frame
  const pp = mapPoint(rect, player.p.x, player.p.y);
  if (ui.camera) {
    const vx = mapPoint(rect, ui.camera.x - VIEW_W / 2 / (ui.camera.zoom || 1), ui.camera.y - VIEW_H / 2 / (ui.camera.zoom || 1));
    const vr = mapPoint(rect, ui.camera.x + VIEW_W / 2 / (ui.camera.zoom || 1), ui.camera.y + VIEW_H / 2 / (ui.camera.zoom || 1));
    ctx.strokeStyle = 'rgba(246, 236, 216, 0.38)';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx.x, vx.y, vr.x - vx.x, vr.y - vx.y);
  }
  const pulse = 0.5 + 0.5 * Math.sin(ui.time * 3.2);
  ctx.strokeStyle = `rgba(255, 214, 130, ${0.35 + pulse * 0.4})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, (detailed ? 10 : 7) + pulse * 3, 0, TAU);
  ctx.stroke();
  ctx.save();
  ctx.translate(pp.x, pp.y);
  ctx.rotate(player.p.facing + Math.PI / 2);
  ctx.fillStyle = '#fff3d6';
  ctx.strokeStyle = '#10233b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -(detailed ? 8 : 5.8));
  ctx.lineTo((detailed ? 5.4 : 4), detailed ? 6 : 4.4);
  ctx.lineTo(0, 3);
  ctx.lineTo(-(detailed ? 5.4 : 4), detailed ? 6 : 4.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // frame
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 5);
  ctx.stroke();
  ctx.restore();
}

function drawChartPanel(ctx, chartBase, terrain, world, ui) {
  const x = 906;
  const y = 452;
  const w = 348;
  const h = 246;
  panel(ctx, x, y, w, h, 14, 'rgba(8, 22, 38, 0.92)', 'rgba(246, 198, 107, 0.36)');
  text(ctx, '群岛海图', x + 18, y + 18, `700 13px ${CJK}`, '#f6ecd8', 'left');
  text(ctx, 'ARCHIPELAGO CHART', x + 84, y + 18, `700 9px ${SERIF}`, 'rgba(246, 198, 107, 0.9)', 'left');
  text(ctx, `潮位 ${Math.round(ui.tideT * 100)}%`, x + w - 16, y + 18, `600 10px ${CJK}`, 'rgba(127, 227, 223, 0.92)', 'right');
  const rect = { x: x + 24, y: y + 32, w: 300, h: 186 };
  drawChart(ctx, chartBase, terrain, world, rect, ui, false);
  text(ctx, '● 灯塔  ▲ 你  ■ 灯油  · 贝壳  — 沙径  ··· 航道', x + w / 2, y + h - 9, `600 9px ${CJK}`, 'rgba(246, 236, 216, 0.62)', 'center');
}

// ------------------------------------------------------------ tide dial

function drawMoonDial(ctx, ui) {
  const { tideT, time } = ui;
  const { panelX: x, panelY: y, panelW: w, panelH: h, trackX: tx, trackTop, trackBottom } = MOON;
  panel(ctx, x, y, w, h, 18, 'rgba(8, 22, 38, 0.93)', 'rgba(246, 198, 107, 0.4)');
  text(ctx, '潮汐', x + w / 2, y + 20, `700 14px ${CJK}`, '#f6ecd8', 'center');
  text(ctx, 'TIDE', x + w / 2, y + 36, `700 9px ${SERIF}`, 'rgba(246, 198, 107, 0.9)', 'center');
  text(ctx, '涨潮 HIGH', x + w / 2, y + 59, `600 9.5px ${CJK}`, 'rgba(127, 227, 223, 0.95)', 'center');
  text(ctx, '退潮 LOW', x + w / 2, y + h - 7, `600 9.5px ${CJK}`, 'rgba(255, 207, 122, 0.95)', 'center');

  // track
  const ty = trackTop - 6;
  const th = trackBottom - trackTop + 12;
  const grad = ctx.createLinearGradient(0, ty, 0, ty + th);
  grad.addColorStop(0, '#1b6f93');
  grad.addColorStop(0.45, '#23848e');
  grad.addColorStop(0.72, '#3a9c99');
  grad.addColorStop(1, '#c79c76');
  ctx.save();
  ctx.fillStyle = 'rgba(4, 12, 22, 0.75)';
  ctx.beginPath();
  ctx.roundRect(tx - 11, ty - 3, 22, th + 6, 11);
  ctx.fill();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(tx - 7, ty, 14, th, 7);
  ctx.fill();
  // ticks
  ctx.strokeStyle = 'rgba(246, 236, 216, 0.4)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= 4; i++) {
    const yy = trackTop + ((trackBottom - trackTop) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(tx - 18, yy);
    ctx.lineTo(tx - 13, yy);
    ctx.stroke();
  }
  // waterline marker
  const wy = tideToY(tideT);
  ctx.fillStyle = '#f6ecd8';
  ctx.beginPath();
  ctx.moveTo(tx + 14, wy);
  ctx.lineTo(tx + 23, wy - 6);
  ctx.lineTo(tx + 23, wy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // moon knob
  const my = wy;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
  ctx.save();
  const halo = ctx.createRadialGradient(tx, my, 2, tx, my, 40);
  halo.addColorStop(0, `rgba(255, 240, 196, ${0.55 + pulse * 0.15})`);
  halo.addColorStop(1, 'rgba(255, 240, 196, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(tx, my, 40, 0, TAU);
  ctx.fill();
  const mg = ctx.createRadialGradient(tx - 7, my - 7, 3, tx, my, 21);
  mg.addColorStop(0, '#fffbe9');
  mg.addColorStop(0.55, '#f8e3b2');
  mg.addColorStop(1, '#d7b070');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(tx, my, 20, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#f6c66b';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // craters
  ctx.fillStyle = 'rgba(154, 118, 74, 0.45)';
  for (const [cx, cy, cr] of [[-6, -5, 4.5], [6, 3, 3.4], [-3, 8, 2.6], [8, -9, 2.2]]) {
    ctx.beginPath();
    ctx.arc(tx + cx, my + cy, cr, 0, TAU);
    ctx.fill();
  }
  // drag handle chevrons
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.85)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(tx - 6, my + dir * 29);
    ctx.lineTo(tx, my + dir * 35);
    ctx.lineTo(tx + 6, my + dir * 29);
    ctx.stroke();
  }
  ctx.restore();

  // state pill under the panel
  const label = tideLabel(tideT);
  const col = label.key === 'high' ? 'rgba(127, 227, 223, 0.95)' : label.key === 'low' ? 'rgba(255, 207, 122, 0.95)' : 'rgba(246, 236, 216, 0.9)';
  panel(ctx, MOON.panelX + 2, 426, MOON.panelW - 4, 25, 12, 'rgba(8, 22, 38, 0.86)', 'rgba(246, 198, 107, 0.3)', 1.2);
  text(ctx, `${label.zh} · ${label.en}`, MOON.panelX + MOON.panelW / 2, 439, `700 10.5px ${CJK}`, col, 'center');
}

// ------------------------------------------------------------ panels

function drawObjectivePanel(ctx, world, ui) {
  const x = 24;
  const y = 20;
  const w = 378;
  const h = 196;
  panel(ctx, x, y, w, h, 16, 'rgba(8, 22, 38, 0.93)', 'rgba(246, 198, 107, 0.42)');
  iconCompass(ctx, x + 30, y + 30, 14, PALETTE.gold);
  text(ctx, 'TIDEBOUND ATLAS', x + 52, y + 25, `700 20px ${SERIF}`, '#f6ecd8');
  text(ctx, '潮汐群岛图志 · TIDAL ARCHIPELAGO', x + 53, y + 43, `600 9.5px ${CJK}`, 'rgba(246, 198, 107, 0.92)');
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 56);
  ctx.lineTo(x + w - 16, y + 56);
  ctx.stroke();

  const lit = world.litCount();
  text(ctx, '任务 TASK', x + 18, y + 71, `700 9.5px ${CJK}`, 'rgba(127, 227, 223, 0.95)');
  text(ctx, `点亮全部五座灯塔 · Light all 5 beacons`, x + 86, y + 71, `600 12px ${CJK}`, '#fff3da');
  text(ctx, `${lit}/5`, x + w - 18, y + 71, `700 14px ${SERIF}`, lit >= 5 ? '#ffd98a' : '#f6ecd8', 'right');

  // progress bar
  const barX = x + 18;
  const barY = y + 82;
  const barW = w - 36;
  ctx.fillStyle = 'rgba(255, 246, 224, 0.12)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 5, 3);
  ctx.fill();
  if (lit > 0) {
    const g = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    g.addColorStop(0, '#ffb347');
    g.addColorStop(1, '#ffe6a8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(barX, barY, (barW * lit) / 5, 5, 3);
    ctx.fill();
  }

  // lighthouse ledger (two columns)
  const colW = (w - 36) / 2;
  for (let i = 0; i < world.lighthouses.length; i++) {
    const lh = world.lighthouses[i];
    const done = world.state.lit[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = x + 18 + col * (colW + 6);
    const cy = y + 104 + row * 19;
    ctx.fillStyle = done ? '#ffd98a' : 'rgba(232, 120, 90, 0.95)';
    ctx.beginPath();
    ctx.arc(cx + 4, cy, 3.6, 0, TAU);
    ctx.fill();
    text(ctx, lh.name, cx + 13, cy, `600 11px ${CJK}`, done ? '#fff3da' : 'rgba(255, 243, 218, 0.72)');
    text(ctx, done ? '✓' : '油', cx + colW - 10, cy, `700 10px ${CJK}`, done ? '#ffd98a' : '#ffb347', 'right');
  }

  // inventory line
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 160);
  ctx.lineTo(x + w - 16, y + 160);
  ctx.stroke();
  iconOil(ctx, x + 28, y + 176, 1.05);
  text(ctx, `携带灯油 × ${world.state.oilCarried}`, x + 43, y + 176, `600 12px ${CJK}`, world.state.oilCarried > 0 ? '#ffd18a' : 'rgba(255, 243, 218, 0.66)');
  iconShell(ctx, x + 186, y + 176, 1, '#f6ecd8');
  text(ctx, `贝壳 ${world.shellCount()}/${world.shells.length}`, x + 198, y + 176, `600 12px ${CJK}`, '#f6ecd8');
  text(ctx, formatTime(world.state.elapsed), x + w - 18, y + 176, `600 11px ${SERIF}`, 'rgba(246, 236, 216, 0.7)', 'right');
}

function drawControlsPanel(ctx, ui) {
  const x = 24;
  const y = 626;
  const w = 268;
  const h = 74;
  panel(ctx, x, y, w, h, 13, 'rgba(8, 22, 38, 0.76)', 'rgba(246, 198, 107, 0.22)', 1.2);
  text(ctx, 'WASD / ↑↓←→  移动    Shift 奔跑', x + 16, y + 18, `600 11px ${CJK}`, 'rgba(246, 236, 216, 0.88)');
  text(ctx, 'F 交互·登船    拖动月亮 改变潮汐', x + 16, y + 36, `600 11px ${CJK}`, 'rgba(246, 236, 216, 0.88)');
  text(ctx, `Tab 全图   P 暂停   M 声音${ui.muted ? ' (关)' : ''}`, x + 16, y + 54, `600 10.5px ${CJK}`, 'rgba(246, 236, 216, 0.62)');
}

function drawRegionBanner(ctx, ui) {
  if (!ui.region) return;
  const r = REGIONS.find((q) => q.id === ui.region) || REGIONS[0];
  const cx = VIEW_W / 2;
  const y = 26;
  const w = 248;
  panel(ctx, cx - w / 2, y, w, 42, 21, 'rgba(8, 22, 38, 0.72)', 'rgba(246, 198, 107, 0.3)', 1.2);
  text(ctx, r.name, cx, y + 15, `700 14px ${CJK}`, '#fff3da', 'center');
  text(ctx, r.en, cx, y + 31, `700 9px ${SERIF}`, 'rgba(246, 198, 107, 0.95)', 'center');
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.5)';
  ctx.lineWidth = 1.2;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 32, y + 36);
    ctx.lineTo(cx + dir * 26, y + 41);
    ctx.lineTo(cx + dir * 32, y + 46);
    ctx.stroke();
  }
}

function drawPrompt(ctx, ui) {
  if (!ui.prompt) return;
  const p = ui.prompt;
  const label = typeof p === 'string' ? p : p.label;
  const sub = typeof p === 'string' ? '' : p.sub || '';
  ctx.save();
  ctx.font = `600 14px ${CJK}`;
  const w1 = ctx.measureText(label).width;
  ctx.font = `700 9px ${SERIF}`;
  const w2 = sub ? ctx.measureText(sub).width : 0;
  const w = Math.max(280, Math.max(w1, w2) + 84);
  const x = VIEW_W / 2 - w / 2;
  const y = 632;
  const h = sub ? 54 : 40;
  panel(ctx, x, y, w, h, 14, 'rgba(8, 22, 38, 0.9)', 'rgba(246, 198, 107, 0.66)', 1.6);
  // F key cap
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.roundRect(x + 14, y + (h - 28) / 2, 30, 28, 7);
  ctx.fill();
  text(ctx, p.key || 'F', x + 29, y + h / 2, `700 15px ${SERIF}`, '#10233b', 'center');
  text(ctx, label, x + 56, y + (sub ? h / 2 - 8 : h / 2), `600 14px ${CJK}`, '#fff3da');
  if (sub) text(ctx, sub, x + 56, y + h / 2 + 11, `700 9px ${SERIF}`, 'rgba(246, 198, 107, 0.92)');
  ctx.restore();
}

function drawToasts(ctx, ui) {
  const now = ui.time;
  const list = ui.toasts.filter((t) => t.until > now).slice(-3);
  let y = 552;
  for (let i = list.length - 1; i >= 0; i--) {
    const t = list[i];
    const remain = t.until - now;
    const a = clamp01(remain / 0.6);
    const tone = t.tone === 'gold' ? '#ffd98a' : t.tone === 'cyan' ? '#8ff0ea' : '#fff3da';
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `600 13px ${CJK}`;
    const w1 = ctx.measureText(t.zh).width;
    ctx.font = `700 9px ${SERIF}`;
    const w2 = t.en ? ctx.measureText(t.en).width : 0;
    const w = Math.max(w1, w2) + 48;
    const x = VIEW_W / 2 - w / 2;
    const h = t.en ? 46 : 32;
    panel(ctx, x, y - h + 8, w, h, 13, 'rgba(8, 22, 38, 0.86)', 'rgba(246, 198, 107, 0.4)', 1.3);
    text(ctx, t.zh, VIEW_W / 2, y - h + 25, `600 13px ${CJK}`, tone, 'center');
    if (t.en) text(ctx, t.en, VIEW_W / 2, y - h + 40, `700 8.5px ${SERIF}`, 'rgba(246, 198, 107, 0.92)', 'center');
    ctx.restore();
    y -= h + 4;
  }
}

// ------------------------------------------------------------ atlas overlay

function drawAtlasOverlay(ctx, chartBase, terrain, world, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 12, 22, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 128;
  const y = 44;
  const w = 1024;
  const h = 632;
  panel(ctx, x, y, w, h, 22, 'rgba(9, 25, 41, 0.96)', 'rgba(246, 198, 107, 0.58)', 2);
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 16);
  ctx.stroke();

  iconCompass(ctx, x + 46, y + 42, 17, PALETTE.gold);
  text(ctx, 'TIDEBOUND ATLAS', x + 74, y + 34, `700 28px ${SERIF}`, '#f6ecd8');
  text(ctx, '潮汐群岛全图 · THE TIDAL ARCHIPELAGO', x + 76, y + 56, `600 11px ${CJK}`, 'rgba(246, 198, 107, 0.95)');
  const label = tideLabel(ui.tideT);
  const col = label.key === 'high' ? '#8ff0ea' : label.key === 'low' ? '#ffd27e' : '#f6ecd8';
  panel(ctx, x + w - 236, y + 24, 210, 40, 14, 'rgba(8, 22, 38, 0.9)', 'rgba(127, 227, 223, 0.42)', 1.3);
  text(ctx, `当前潮位 ${Math.round(ui.tideT * 100)}% · ${label.zh}`, x + w - 131, y + 38, `700 11px ${CJK}`, col, 'center');
  text(ctx, label.en, x + w - 131, y + 53, `700 8.5px ${SERIF}`, 'rgba(246, 236, 216, 0.75)', 'center');

  const mapRect = { x: x + 44, y: y + 88, w: 660, h: 440 };
  drawChart(ctx, chartBase, terrain, world, mapRect, ui, true);

  // right column: task ledger + legends
  const rx = x + 728;
  const rw = 264;
  panel(ctx, rx, y + 88, rw, 208, 14, 'rgba(6, 18, 30, 0.8)', 'rgba(246, 198, 107, 0.26)', 1.2);
  text(ctx, '灯塔任务 · BEACON LEDGER', rx + 16, y + 108, `700 10px ${CJK}`, 'rgba(127, 227, 223, 0.95)');
  text(ctx, `${world.litCount()} / 5`, rx + rw - 16, y + 108, `700 12px ${SERIF}`, '#ffd98a', 'right');
  for (let i = 0; i < world.lighthouses.length; i++) {
    const lh = world.lighthouses[i];
    const done = world.state.lit[i];
    const ry = y + 132 + i * 30;
    lighthouseIcon(ctx, rx + 26, ry, done, 0.85);
    text(ctx, lh.name, rx + 42, ry - 5, `600 12px ${CJK}`, done ? '#fff3da' : 'rgba(255, 243, 218, 0.78)');
    text(ctx, done ? '已点亮 · LIT' : `待送灯油 · NEEDS OIL`, rx + 42, ry + 9, `700 8px ${SERIF}`, done ? 'rgba(255, 217, 138, 0.95)' : 'rgba(232, 120, 90, 0.95)');
  }

  panel(ctx, rx, y + 306, rw, 114, 14, 'rgba(6, 18, 30, 0.8)', 'rgba(246, 198, 107, 0.26)', 1.2);
  text(ctx, '航线图例 · ROUTE LEGEND', rx + 16, y + 326, `700 10px ${CJK}`, 'rgba(127, 227, 223, 0.95)');
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = '#ffd27e';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(rx + 16, y + 348); ctx.lineTo(rx + 66, y + 348); ctx.stroke();
  ctx.restore();
  text(ctx, '退潮沙径 · LOW-TIDE CAUSEWAY', rx + 76, y + 348, `600 10px ${CJK}`, '#ffd27e');
  ctx.save();
  ctx.setLineDash([2, 5]);
  ctx.strokeStyle = '#8ff0ea';
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(rx + 16, y + 372); ctx.lineTo(rx + 66, y + 372); ctx.stroke();
  ctx.restore();
  text(ctx, '涨潮航道 · HIGH-TIDE SEA LANE', rx + 76, y + 372, `600 10px ${CJK}`, '#8ff0ea');
  text(ctx, '拖动右侧月亮改变潮汐，海陆两条路网随之打开', rx + 16, y + 398, `600 9.5px ${CJK}`, 'rgba(246, 236, 216, 0.66)');

  panel(ctx, rx, y + 430, rw, 126, 14, 'rgba(6, 18, 30, 0.8)', 'rgba(246, 198, 107, 0.26)', 1.2);
  text(ctx, '行囊与见闻 · SATCHEL', rx + 16, y + 450, `700 10px ${CJK}`, 'rgba(127, 227, 223, 0.95)');
  iconOil(ctx, rx + 24, y + 472, 0.9);
  text(ctx, `灯油 × ${world.state.oilCarried}`, rx + 38, y + 472, `600 11px ${CJK}`, '#ffd18a');
  iconShell(ctx, rx + 140, y + 472, 0.85);
  text(ctx, `贝壳 ${world.shellCount()}/${world.shells.length}`, rx + 152, y + 472, `600 11px ${CJK}`, '#f6ecd8');
  text(ctx, `步行 ${(world.state.footDistance / 1000).toFixed(1)} km · 航行 ${(world.state.boatDistance / 1000).toFixed(1)} km`, rx + 16, y + 498, `600 10px ${CJK}`, 'rgba(246, 236, 216, 0.75)');
  text(ctx, `潮汐钟 ${formatTime(world.state.elapsed)}`, rx + 16, y + 518, `600 10px ${CJK}`, 'rgba(246, 236, 216, 0.75)');
  text(ctx, 'Tab 或 Esc 关闭海图', rx + 16, y + 540, `600 9.5px ${CJK}`, 'rgba(246, 198, 107, 0.8)');

  // bottom route ledger
  const by = y + 548;
  text(ctx, '退潮步道', x + 44, by + 12, `700 10px ${CJK}`, '#ffd27e');
  text(ctx, LOW_ROUTES.map((r) => r.name).join(' · '), x + 104, by + 12, `600 10px ${CJK}`, 'rgba(255, 243, 218, 0.82)');
  text(ctx, '涨潮航道', x + 44, by + 32, `700 10px ${CJK}`, '#8ff0ea');
  text(ctx, HIGH_ROUTES.map((r) => r.name).join(' · '), x + 104, by + 32, `600 10px ${CJK}`, 'rgba(255, 243, 218, 0.82)');
  text(ctx, `${REGIONS.map((r) => r.name).join('  ·  ')}  —  五座灯塔，六罐灯油，十四枚贝壳`, x + 44, by + 56, `600 10px ${CJK}`, 'rgba(246, 236, 216, 0.66)');
  ctx.restore();
}

// ------------------------------------------------------------ title & overlays

function drawTitleScreen(ctx, chartBase, terrain, world, ui) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(5, 15, 28, 0.62)');
  g.addColorStop(0.55, 'rgba(5, 15, 28, 0.5)');
  g.addColorStop(1, 'rgba(5, 15, 28, 0.86)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cx = 640;
  ctx.strokeStyle = 'rgba(246, 198, 107, 0.6)';
  ctx.lineWidth = 1.6;
  for (const [yy, hw] of [[118, 250], [492, 250]]) {
    ctx.beginPath();
    ctx.moveTo(cx - hw, yy);
    ctx.lineTo(cx + hw, yy);
    ctx.stroke();
  }
  iconCompass(ctx, cx, 86, 18, PALETTE.gold);
  text(ctx, 'T I D E B O U N D   A T L A S', cx, 176, `700 65px ${SERIF}`, '#f6ecd8', 'center');
  text(ctx, '潮 汐 群 岛 图 志', cx, 236, `700 27px ${CJK}`, '#f6c66b', 'center');
  text(ctx, 'A hand-drawn tidal open world — drag the moon, rewrite the map.', cx, 282, `italic 400 18px ${SERIF}`, 'rgba(246, 236, 216, 0.86)', 'center');
  text(ctx, '拖动月亮改变潮汐：退潮时沙脊浮出可步行，涨潮时航道打开可掌舟，', cx, 322, `600 14px ${CJK}`, 'rgba(246, 236, 216, 0.82)', 'center');
  text(ctx, '把六罐灯油送到五座灯塔，收集散落群岛的十四枚贝壳。', cx, 346, `600 14px ${CJK}`, 'rgba(246, 236, 216, 0.82)', 'center');

  // three feature cards
  const cards = [
    { t: '月相潮汐', e: 'DRAG THE MOON', d: '右侧月亮就是一整片海的潮位。', c: '#8ff0ea' },
    { t: '海陆两路', e: 'TWO ROUTE NETS', d: '琥珀沙径步行，青色航道乘月牙舟。', c: '#ffd27e' },
    { t: '五座灯塔', e: 'FIVE BEACONS', d: '寻灯油、点灯塔，看群岛逐一亮起。', c: '#ffb347' },
  ];
  const cw = 228;
  const gap = 18;
  const sx = cx - (cw * 3 + gap * 2) / 2;
  cards.forEach((c, i) => {
    const x = sx + i * (cw + gap);
    panel(ctx, x, 378, cw, 82, 14, 'rgba(8, 22, 38, 0.8)', 'rgba(246, 198, 107, 0.32)', 1.3);
    text(ctx, c.t, x + 18, 398, `700 14px ${CJK}`, c.c);
    text(ctx, c.e, x + 18, 414, `700 8.5px ${SERIF}`, 'rgba(246, 198, 107, 0.85)');
    text(ctx, c.d, x + 18, 438, `600 11px ${CJK}`, 'rgba(246, 236, 216, 0.8)');
  });

  const pulse = 0.6 + 0.4 * Math.sin(ui.time * 3);
  panel(ctx, cx - 190, 524, 380, 50, 25, `rgba(246, 198, 107, ${0.14 + pulse * 0.1})`, `rgba(246, 198, 107, ${0.6 + pulse * 0.35})`, 1.8);
  text(ctx, '按 Enter 或点击开始 · BEGIN THE WATCH', cx, 543, `700 16px ${CJK}`, '#fff3da', 'center');
  text(ctx, 'WASD 移动 · Shift 奔跑 · F 交互 · 拖动月亮 · Tab 海图 · M 声音', cx, 598, `600 11px ${CJK}`, 'rgba(246, 236, 216, 0.7)', 'center');
  text(ctx, 'A TIDEBOUND ATLAS expedition · drawn in canvas & WebAudio · plays offline', cx, 684, `italic 400 11px ${SERIF}`, 'rgba(246, 236, 216, 0.45)', 'center');
  ctx.restore();
}

function drawCompleteOverlay(ctx, world, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 12, 22, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 560;
  const h = 344;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 10;
  panel(ctx, x, y, w, h, 24, 'rgba(9, 25, 41, 0.96)', 'rgba(246, 198, 107, 0.7)', 2);
  iconCompass(ctx, VIEW_W / 2, y + 46, 22, PALETTE.gold);
  text(ctx, '五灯齐明', VIEW_W / 2, y + 98, `700 40px ${CJK}`, '#ffe0a0', 'center');
  text(ctx, 'ALL FIVE LIGHTS BURN', VIEW_W / 2, y + 136, `700 14px ${SERIF}`, 'rgba(246, 198, 107, 0.95)', 'center');
  text(ctx, '潮汐钟从此不再停摆。群岛的夜航人，都看得见回家的方向。', VIEW_W / 2, y + 176, `600 13px ${CJK}`, 'rgba(246, 236, 216, 0.88)', 'center');
  text(ctx, `用时 ${formatTime(world.state.elapsed)}   ·   贝壳 ${world.shellCount()}/${world.shells.length}   ·   步行 ${(world.state.footDistance / 1000).toFixed(1)} km   ·   航行 ${(world.state.boatDistance / 1000).toFixed(1)} km`, VIEW_W / 2, y + 226, `600 12px ${CJK}`, 'rgba(246, 236, 216, 0.82)', 'center');
  panel(ctx, VIEW_W / 2 - 150, y + 266, 300, 42, 21, 'rgba(246, 198, 107, 0.16)', 'rgba(246, 198, 107, 0.6)', 1.5);
  text(ctx, 'Enter 继续漫游 · R 重新启程', VIEW_W / 2, y + 287, `700 13px ${CJK}`, '#fff3da', 'center');
  ctx.restore();
}

function drawPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 12, 22, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 420;
  const h = 190;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  panel(ctx, x, y, w, h, 20, 'rgba(9, 25, 41, 0.95)', 'rgba(246, 198, 107, 0.55)', 1.8);
  text(ctx, '已暂停', VIEW_W / 2, y + 56, `700 28px ${CJK}`, '#f6ecd8', 'center');
  text(ctx, 'PAUSED', VIEW_W / 2, y + 86, `700 12px ${SERIF}`, 'rgba(246, 198, 107, 0.95)', 'center');
  text(ctx, 'P / Esc 继续    R 回到标题    M 声音', VIEW_W / 2, y + 132, `600 12px ${CJK}`, 'rgba(246, 236, 216, 0.8)', 'center');
  ctx.restore();
}

export function createHud(terrain) {
  const chartBase = buildChartBase(terrain);

  function draw(ctx, ui) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (ui.screen === 'title') {
      drawTitleScreen(ctx, chartBase, terrain, ui.world, ui);
      return;
    }
    drawObjectivePanel(ctx, ui.world, ui);
    drawRegionBanner(ctx, ui);
    drawMoonDial(ctx, ui);
    drawChartPanel(ctx, chartBase, terrain, ui.world, ui);
    drawControlsPanel(ctx, ui);
    drawPrompt(ctx, ui);
    drawToasts(ctx, ui);
    if (ui.atlas) drawAtlasOverlay(ctx, chartBase, terrain, ui.world, ui);
    if (ui.screen === 'complete') drawCompleteOverlay(ctx, ui.world, ui);
    else if (ui.screen === 'paused') drawPauseOverlay(ctx);
  }

  return { draw, chartBase };
}
