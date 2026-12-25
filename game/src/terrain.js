// The archipelago height field. A single 480x320 elevation grid drives walking,
// sailing, the painted world backdrop, the shoreline foam and both charts.
// Low-tide causeways are raised ridges; high-tide sea lanes are carved channels.

import { WORLD, TIDE, ISLANDS, LOW_ROUTES, HIGH_ROUTES } from './config.js';
import { clamp, clamp01, lerp, smoothstep, fbm, valueNoise, sampleCurve, distToPolyline, hexToRgb } from './util.js';

const LAGOON = { x: 1950, y: 660, floor: 0.305, crest: 0.408, ringR: 236, ringW: 36, outer: 292 };

const LAND_STOPS = [
  [0.42, [176, 132, 99]],
  [0.48, [200, 158, 118]],
  [0.54, [224, 190, 141]],
  [0.585, [236, 205, 155]],
  [0.625, [214, 197, 138]],
  [0.665, [172, 184, 124]],
  [0.715, [131, 166, 108]],
  [0.77, [123, 162, 104]],
  [0.82, [142, 170, 114]],
  [0.86, [160, 160, 130]],
  [0.9, [168, 158, 142]],
  [1.02, [187, 176, 160]],
];

const WATER_STOPS = [
  [0.0, [152, 223, 203]],
  [0.06, [120, 205, 194]],
  [0.14, [82, 176, 176]],
  [0.28, [46, 129, 153]],
  [0.46, [27, 88, 122]],
  [0.72, [17, 53, 88]],
];

const REGION_TINTS = {
  village: [7, 2, -4],
  bay: [9, -2, -5],
  tower: [-4, 0, 8],
  mirror: [-8, 6, 5],
  cape: [7, 1, 5],
};

function sampleStops(stops, v) {
  if (v <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const a = stops[i - 1];
      const b = stops[i];
      const t = (v - a[0]) / (b[0] - a[0]);
      return [lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)];
    }
  }
  return stops[stops.length - 1][1];
}

export function createTerrain() {
  const { gx, gy, cell, w, h } = WORLD;
  const elev = new Float32Array(gx * gy);
  const nA = new Float32Array(gx * gy);
  const nB = new Float32Array(gx * gy);
  const nC = new Float32Array(gx * gy);
  const grain = new Float32Array(gx * gy);
  const tint = new Uint8Array(gx * gy);
  const landRGB = new Uint8Array(gx * gy * 3);
  const shade = new Float32Array(gx * gy);

  const lowRoutes = LOW_ROUTES.map((r) => ({ ...r, pts: sampleCurve(r.pts, 16) }));
  const highRoutes = HIGH_ROUTES.map((r) => ({ ...r, pts: sampleCurve(r.pts, 14) }));

  // --- 1. Base elevation: open sea floor + island blobs ---------------------
  for (let j = 0; j < gy; j++) {
    for (let i = 0; i < gx; i++) {
      const k = j * gx + i;
      const x = (i + 0.5) * cell;
      const y = (j + 0.5) * cell;
      nA[k] = fbm(x * 0.0031, y * 0.0031, 4, 11);
      nB[k] = fbm(x * 0.011 + 40, y * 0.011 - 20, 3, 37);
      nC[k] = fbm(x * 0.028, y * 0.028, 2, 71);
      grain[k] = valueNoise(x * 0.37, y * 0.37, 91) - 0.5;

      let hh = 0.085 + nA[k] * 0.05 + nB[k] * 0.025;
      let bestTint = 2;
      let bestScore = 0;
      for (let n = 0; n < ISLANDS.length; n++) {
        const isl = ISLANDS[n];
        const qx = (x - isl.cx) / isl.rx;
        const qy = (y - isl.cy) / isl.ry;
        const q = Math.sqrt(qx * qx + qy * qy);
        if (q < 1.32) {
          const base = isl.peak - (isl.peak - 0.155) * smoothstep(0.3, 1.15, q);
          const hi = base + (nB[k] - 0.5) * 0.065 + (nA[k] - 0.5) * 0.03;
          if (hi > hh) {
            hh = hi;
            const score = 1 - q;
            if (score > bestScore) {
              bestScore = score;
              bestTint = isl.tint === 'village' ? 0 : isl.tint === 'tower' ? 2 : isl.tint === 'mirror' ? 3 : isl.tint === 'cape' ? 4 : 1;
            }
          }
        }
      }

      // Mirror Lagoon: a ring reef enclosing a shallow tidal floor.
      const lr = Math.hypot(x - LAGOON.x, y - LAGOON.y);
      if (lr < LAGOON.outer + 42) {
        const floor = LAGOON.floor + (nB[k] - 0.5) * 0.022;
        const crest = Math.exp(-Math.pow((lr - LAGOON.ringR) / LAGOON.ringW, 2));
        let lag = Math.max(floor, 0.3 + (LAGOON.crest - 0.3) * crest + (nB[k] - 0.5) * 0.018);
        const outer = smoothstep(LAGOON.outer, LAGOON.outer + 42, lr);
        lag = lerp(lag, hh, outer);
        if (lag > hh) {
          hh = lag;
          if (lr < 160) bestTint = 3;
          else if (lr < 300 && bestScore < 0.2) bestTint = 3;
        }
      }

      elev[k] = clamp(hh, 0.02, 0.99);
      tint[k] = bestTint;
    }
  }

  // --- 2. Carve the high-tide lanes into deep channels ----------------------
  const carveChannel = (pts, halfCore, halfEdge, target) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = halfEdge + cell;
    const i0 = Math.max(0, Math.floor((minX - pad) / cell));
    const i1 = Math.min(gx - 1, Math.ceil((maxX + pad) / cell));
    const j0 = Math.max(0, Math.floor((minY - pad) / cell));
    const j1 = Math.min(gy - 1, Math.ceil((maxY + pad) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * gx + i;
        const x = (i + 0.5) * cell;
        const y = (j + 0.5) * cell;
        const d = distToPolyline(x, y, pts);
        if (d >= halfEdge) continue;
        const mix = 1 - smoothstep(halfCore, halfEdge, d);
        const floor = target + nB[k] * 0.02;
        elev[k] = Math.min(elev[k], lerp(elev[k], floor, mix));
      }
    }
  };

  for (const r of highRoutes) carveChannel(r.pts, 24, 66, 0.036);

  // --- 3. Raise the low-tide causeways as sand-and-stone ridges -------------
  const raiseRidge = (pts) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = 110;
    const i0 = Math.max(0, Math.floor((minX - pad) / cell));
    const i1 = Math.min(gx - 1, Math.ceil((maxX + pad) / cell));
    const j0 = Math.max(0, Math.floor((minY - pad) / cell));
    const j1 = Math.min(gy - 1, Math.ceil((maxY + pad) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * gx + i;
        const x = (i + 0.5) * cell;
        const y = (j + 0.5) * cell;
        const d = distToPolyline(x, y, pts);
        if (d >= 96) continue;
        const ridge = 0.407 - 0.125 * smoothstep(24, 90, d) + (nB[k] - 0.5) * 0.014 + (nC[k] - 0.5) * 0.008;
        // Raise low seabed to the sandbar crest; also cut down shallow saddle shelves
        // (0.47-0.58) so a causeway between two islands is genuinely intertidal.
        if (ridge > elev[k]) {
          elev[k] = ridge;
        } else if (d < 26 && elev[k] < 0.58) {
          elev[k] = ridge;
        }
      }
    }
  };

  for (const r of lowRoutes) raiseRidge(r.pts);

  // --- 4. Bake static land colour + hill-shading ----------------------------
  const sample = (i, j) => elev[Math.max(0, Math.min(gy - 1, j)) * gx + Math.max(0, Math.min(gx - 1, i))];
  for (let j = 0; j < gy; j++) {
    for (let i = 0; i < gx; i++) {
      const k = j * gx + i;
      const e = elev[k];
      const dx = sample(i + 1, j) - sample(i - 1, j);
      const dy = sample(i, j + 1) - sample(i, j - 1);
      const s = clamp(1 - (dx + dy) * 5.2, 0.8, 1.2);
      shade[k] = s;
      let rgb = sampleStops(LAND_STOPS, e);
      const tc = REGION_TINTS[['village', 'bay', 'tower', 'mirror', 'cape'][tint[k]]] || [0, 0, 0];
      const mott = (nC[k] - 0.5) * 22;
      const g = grain[k] * 10;
      const r = clamp(rgb[0] + tc[0] + mott + g, 0, 255) * s;
      const gg = clamp(rgb[1] + tc[1] + mott * 0.9 + g, 0, 255) * s;
      const b = clamp(rgb[2] + tc[2] + mott * 0.7 + g, 0, 255) * s;
      landRGB[k * 3] = clamp(r, 0, 255);
      landRGB[k * 3 + 1] = clamp(gg, 0, 255);
      landRGB[k * 3 + 2] = clamp(b, 0, 255);
    }
  }

  // --- Samplers -------------------------------------------------------------
  function elevAt(x, y) {
    const fx = x / cell - 0.5;
    const fy = y / cell - 0.5;
    if (fx < 0 || fy < 0 || fx >= gx - 1 || fy >= gy - 1) return 0.06;
    const ix = fx | 0;
    const iy = fy | 0;
    const tx = fx - ix;
    const ty = fy - iy;
    const k = iy * gx + ix;
    const a = elev[k] * (1 - tx) + elev[k + 1] * tx;
    const b = elev[k + gx] * (1 - tx) + elev[k + gx + 1] * tx;
    return a * (1 - ty) + b * ty;
  }

  const inside = (x, y) => x > 24 && y > 24 && x < w - 24 && y < h - 24;
  const depthAt = (x, y, sea) => sea - elevAt(x, y);
  const isWalkable = (x, y, sea) => inside(x, y) && depthAt(x, y, sea) <= TIDE.wade;
  const isSailable = (x, y, sea) => inside(x, y) && depthAt(x, y, sea) >= TIDE.draft;
  const isDryLand = (x, y) => elevAt(x, y) >= 0.66;

  function nearestWalkable(x, y, sea, maxR = 1400) {
    if (isWalkable(x, y, sea)) return { x, y };
    for (let r = 24; r <= maxR; r += 24) {
      const n = Math.max(8, Math.floor((r * Math.PI * 2) / 26));
      let best = null;
      let bestD = Infinity;
      for (let a = 0; a < n; a++) {
        const ang = (a / n) * Math.PI * 2;
        const px = x + Math.cos(ang) * r;
        const py = y + Math.sin(ang) * r;
        if (isWalkable(px, py, sea)) {
          const d = Math.hypot(px - x, py - y);
          if (d < bestD) {
            bestD = d;
            best = { x: px, y: py };
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  function nearestSailable(x, y, sea, maxR = 1600) {
    if (isSailable(x, y, sea)) return { x, y };
    for (let r = 24; r <= maxR; r += 24) {
      const n = Math.max(8, Math.floor((r * Math.PI * 2) / 26));
      for (let a = 0; a < n; a++) {
        const ang = (a / n) * Math.PI * 2;
        const px = x + Math.cos(ang) * r;
        const py = y + Math.sin(ang) * r;
        if (isSailable(px, py, sea)) return { x: px, y: py };
      }
    }
    return null;
  }

  // --- Painted layer (low-res watercolour, scaled up by the renderer) -------
  let imgData = null;

  function paintRGB(sea, chart) {
    const data = imgData.data;
    const lean = chart ? 1 : 0;
    for (let k = 0; k < gx * gy; k++) {
      const e = elev[k];
      let r, g, b;
      if (e < sea) {
        const depth = sea - e;
        const wc = sampleStops(WATER_STOPS, depth);
        const mott = (nC[k] - 0.5) * 14 + grain[k] * 7;
        r = wc[0] + mott - lean * 4;
        g = wc[1] + mott - lean * 2;
        b = wc[2] + mott + lean * 6;
        // a faint warm horizon glint in the shallows
        if (depth < 0.08) {
          const gl = (1 - depth / 0.08) * 16;
          r += gl;
          g += gl * 0.7;
        }
        const s = shade[k] * 0.92 + 0.08;
        r *= s;
        g *= s;
        b *= s;
      } else {
        r = landRGB[k * 3];
        g = landRGB[k * 3 + 1];
        b = landRGB[k * 3 + 2];
        const shore = smoothstep(0.045, 0.0, e - sea);
        if (shore > 0) {
          r = lerp(r, 164, shore * 0.55);
          g = lerp(g, 124, shore * 0.55);
          b = lerp(b, 94, shore * 0.55);
        }
        const warm = lean * 6;
        r += warm;
        g += warm * 0.5;
      }
      const o = k * 4;
      data[o] = clamp(r, 0, 255);
      data[o + 1] = clamp(g, 0, 255);
      data[o + 2] = clamp(b, 0, 255);
      data[o + 3] = 255;
    }
  }

  let canvas = null;
  let cachedSea = -99;
  let cachedChart = false;

  function paintCanvas(sea, isChart) {
    if (!imgData) imgData = new ImageData(gx, gy);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = gx;
      canvas.height = gy;
    }
    if (Math.abs(sea - cachedSea) > 0.0016 || cachedChart !== isChart) {
      paintRGB(sea, isChart);
      canvas.getContext('2d').putImageData(imgData, 0, 0);
      cachedSea = sea;
      cachedChart = isChart;
    }
    return canvas;
  }

  // --- Shoreline foam contour via marching squares ---------------------------
  const COARSE = 2;
  const cw = Math.floor((gx - 1) / COARSE) + 1;
  const ch = Math.floor((gy - 1) / COARSE) + 1;
  let contourSea = -99;
  let contourSegs = [];

  function buildContours(sea) {
    if (Math.abs(sea - contourSea) < 0.0016) return contourSegs;
    const segs = [];
    const val = (ix, iy) => elev[Math.min(gy - 1, iy * COARSE) * gx + Math.min(gx - 1, ix * COARSE)];
    const px = (ix) => (ix * COARSE + 0.5) * cell;
    const py = (iy) => (iy * COARSE + 0.5) * cell;
    for (let iy = 0; iy < ch - 1; iy++) {
      for (let ix = 0; ix < cw - 1; ix++) {
        const a = val(ix, iy);
        const b = val(ix + 1, iy);
        const c = val(ix + 1, iy + 1);
        const d = val(ix, iy + 1);
        const idx = (a > sea ? 8 : 0) | (b > sea ? 4 : 0) | (c > sea ? 2 : 0) | (d > sea ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const top = { x: px(ix) + ((sea - a) / (b - a)) * COARSE * cell, y: py(iy) };
        const right = { x: px(ix + 1), y: py(iy) + ((sea - b) / (c - b)) * COARSE * cell };
        const bottom = { x: px(ix) + ((sea - d) / (c - d)) * COARSE * cell, y: py(iy + 1) };
        const left = { x: px(ix), y: py(iy) + ((sea - a) / (d - a)) * COARSE * cell };
        const push = (p, q) => segs.push(p.x, p.y, q.x, q.y);
        switch (idx) {
          case 1: push(left, bottom); break;
          case 2: push(bottom, right); break;
          case 3: push(left, right); break;
          case 4: push(top, right); break;
          case 5: push(top, left); push(bottom, right); break;
          case 6: push(top, bottom); break;
          case 7: push(top, left); break;
          case 8: push(top, left); break;
          case 9: push(top, bottom); break;
          case 10: push(top, right); push(left, bottom); break;
          case 11: push(top, right); break;
          case 12: push(left, right); break;
          case 13: push(bottom, right); break;
          case 14: push(left, bottom); break;
        }
      }
    }
    contourSegs = segs;
    contourSea = sea;
    return segs;
  }

  return {
    elev, gx, gy, cell, w, h,
    lowRoutes, highRoutes,
    elevAt, depthAt, isWalkable, isSailable, isDryLand,
    nearestWalkable, nearestSailable,
    paintCanvas, buildContours,
  };
}

export function seaForTide(t) {
  return TIDE.min + (TIDE.max - TIDE.min) * clamp01(t);
}

export function tideLabel(t) {
  if (t <= TIDE.lowCut) return { key: 'low', zh: '退潮', en: 'LOW TIDE' };
  if (t >= TIDE.highCut) return { key: 'high', zh: '涨潮', en: 'HIGH TIDE' };
  return { key: 'slack', zh: '潮平', en: 'SLACK TIDE' };
}
