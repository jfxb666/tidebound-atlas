// World entities, story progress, deterministic prop placement and saving.
// Everything that lives on the islands — five lighthouses, oil cans, shells,
// piers, houses, trees, route markers — is laid out here from config + terrain.

import {
  WORLD, TIDE, START, LIGHTHOUSES, OIL_CANS, SHELLS, JETTIES, LANDMARKS, REGIONS,
  LOW_ROUTES, HIGH_ROUTES, PALETTE,
} from './config.js';
import { mulberry32, sampleCurve, polylineLength, pointAlong, dist, clamp } from './util.js';

const SAVE_KEY = 'tidebound-atlas-save-v1';

function placeAlong(pts, spacing, offset, phase = 0) {
  const out = [];
  const total = polylineLength(pts);
  const n = Math.max(2, Math.floor(total / spacing));
  for (let i = 0; i <= n; i++) {
    const t = (i + phase) / (n + 1);
    const p = pointAlong(pts, clamp(t, 0.02, 0.98));
    const side = i % 2 === 0 ? 1 : -1;
    const nx = Math.cos(p.angle + Math.PI / 2) * offset * side;
    const ny = Math.sin(p.angle + Math.PI / 2) * offset * side;
    out.push({ x: p.x + nx, y: p.y + ny, angle: p.angle, t });
  }
  return out;
}

export function createWorld(terrain) {
  const rand = mulberry32(20261224);

  const lighthouses = LIGHTHOUSES.map((l, i) => ({ ...l, index: i, lit: false }));
  const oils = OIL_CANS.map((o, i) => ({ ...o, index: i, taken: false }));
  const shells = SHELLS.map((s, i) => ({ ...s, index: i, taken: false }));
  const jetties = JETTIES.map((j) => ({ ...j }));
  const lowRoutes = terrain.lowRoutes;
  const highRoutes = terrain.highRoutes;

  const state = {
    lit: lighthouses.map(() => false),
    oilTaken: oils.map(() => false),
    shellsTaken: shells.map(() => false),
    oilCarried: 0,
    elapsed: 0,
    footDistance: 0,
    boatDistance: 0,
    completed: false,
    tideT: 0.02,
    visited: { low: false, high: false },
  };

  // --- deterministic prop placement ---------------------------------------
  const props = [];
  const add = (p) => props.push(p);

  const nearLow = (x, y, r) => lowRoutes.some((rt) => rt.pts.some((p) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < r * r));
  const nearHigh = (x, y, r) => highRoutes.some((rt) => rt.pts.some((p) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < r * r));
  const nearPoint = (x, y, pts, r) => pts.some((p) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < r * r);

  // Village houses
  const houses = [
    [668, 1868, -0.15, PALETTE.roofCoral, 112, 78, 0],
    [782, 1828, 0.08, PALETTE.roofPlum, 100, 72, 1],
    [950, 1856, 0.22, PALETTE.roofTeal, 118, 80, 2],
    [1062, 1946, 0.55, PALETTE.roofCoral, 104, 74, 3],
    [1014, 2082, -0.1, PALETTE.roofTeal, 120, 82, 4],
    [864, 2110, 0.05, PALETTE.roofCoral, 108, 76, 5],
    [706, 2096, -0.12, PALETTE.roofPlum, 116, 78, 6],
    [600, 1968, -0.4, PALETTE.roofTeal, 102, 74, 7],
    [742, 2206, 0.2, PALETTE.roofCoral, 112, 78, 8],
    [970, 2216, -0.25, PALETTE.roofPlum, 100, 72, 9],
    [1146, 1844, 0.5, PALETTE.roofCoral, 96, 70, 10],
    [566, 1840, -0.2, PALETTE.roofCoral, 88, 66, 11],
  ];
  for (const [x, y, rot, roof, w, d, seed] of houses) add({ kind: 'house', x, y, rot, roof, w, d, seed, y0: y });
  add({ kind: 'mill', x: 548, y: 2072, rot: -0.2, seed: 3, y0: 2072 });
  add({ kind: 'clock', x: 820, y: 1916, y0: 1916 });
  add({ kind: 'awning', x: 902, y: 2014, rot: 0.08, seed: 5, y0: 2014 });
  add({ kind: 'awning', x: 752, y: 2018, rot: -0.08, seed: 9, y0: 2018 });
  add({ kind: 'crates', x: 958, y: 1978, rot: 0.3, y0: 1978 });
  add({ kind: 'crates', x: 628, y: 2014, rot: -0.2, y0: 2014 });
  add({ kind: 'lantern', x: 778, y: 1930, y0: 1930 });
  add({ kind: 'lantern', x: 864, y: 1930, y0: 1930 });
  add({ kind: 'lantern', x: 820, y: 2014, y0: 2014 });
  add({ kind: 'lantern', x: 744, y: 1610, y0: 1610 });
  add({ kind: 'signpost', x: 1300, y: 1870, rot: 0.2, y0: 1870 });

  // Tower isle: ruin observatory + croft shed + standing stones
  add({ kind: 'ruin', x: 2888, y: 1092, y0: 1092 });
  add({ kind: 'shed', x: 2784, y: 1262, rot: -0.25, seed: 4, y0: 1262 });
  add({ kind: 'shed', x: 560, y: 676, rot: 0.25, seed: 8, y0: 676 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    add({ kind: 'stone', x: 3182 + Math.cos(a) * 52, y: 1168 + Math.sin(a) * 40, scale: 0.8 + (i % 2) * 0.25, y0: 1168 + Math.sin(a) * 40 });
  }
  // Cape standing stones
  const capeStones = [[3348, 2206], [3380, 2232], [3314, 2176], [3412, 2236]];
  for (let i = 0; i < capeStones.length; i++) {
    add({ kind: 'stone', x: capeStones[i][0], y: capeStones[i][1], scale: 0.75 + (i % 3) * 0.18, y0: capeStones[i][1] });
  }
  // Wreckers' reef stones / cairn
  add({ kind: 'stone', x: 472, y: 690, scale: 0.9, y0: 690 });
  add({ kind: 'stone', x: 648, y: 566, scale: 0.7, y0: 566 });
  add({ kind: 'wreck', x: 982, y: 788, rot: -0.42, y0: 788 });
  add({ kind: 'crates', x: 896, y: 804, rot: 0.2, y0: 804 });
  add({ kind: 'crates', x: 1064, y: 762, rot: -0.4, y0: 762 });
  add({ kind: 'lantern', x: 1052, y: 840, y0: 840 });
  // Mirror lagoon moonstones
  const mirrorStones = [[1868, 648], [2014, 640], [1908, 596]];
  for (const [sx, sy] of mirrorStones) add({ kind: 'moonstone', x: sx, y: sy, scale: 0.85, y0: sy });
  // piers
  for (const j of jetties) add({ kind: 'pier', x: j.bx, y: j.by, ax: j.ax, ay: j.ay, y0: Math.max(j.by, j.ay) + 2 });

  // Route markers: wooden stakes on causeways, lantern buoys on sailing lanes
  for (const r of lowRoutes) {
    for (const p of placeAlong(r.pts, 138, 17)) {
      add({ kind: 'stake', x: p.x, y: p.y, y0: p.y });
    }
  }
  for (const r of highRoutes) {
    for (const p of placeAlong(r.pts, 205, 24, 0.25)) {
      add({ kind: 'buoy', x: p.x, y: p.y, y0: p.y, phase: rand() * 6.28 });
    }
  }

  // Groves of trees, then scattered singles
  const groves = [
    [400, 2260, 5], [610, 2230, 4], [1160, 1730, 5], [1104, 1990, 3], [430, 1930, 3],
    [2720, 1490, 5], [2770, 1330, 4], [3290, 1390, 4], [2620, 1010, 5], [3240, 1120, 4],
    [3260, 1320, 3], [450, 640, 4], [700, 548, 3], [1860, 596, 2], [2020, 716, 2],
    [3540, 2040, 3], [3320, 2260, 2], [700, 1760, 3], [940, 1760, 2],
  ];
  const treeBlocker = (x, y) => {
    if (x < 60 || y < 60 || x > WORLD.w - 60 || y > WORLD.h - 60) return true;
    if (dist(x, y, START.x, START.y) < 105) return true;
    for (const h of houses) if (dist(x, y, h[0], h[1]) < 105) return true;
    for (const l of lighthouses) if (dist(x, y, l.x, l.y) < 125) return true;
    for (const o of oils) if (dist(x, y, o.x, o.y) < 46) return true;
    for (const s of shells) if (dist(x, y, s.x, s.y) < 40) return true;
    for (const j of jetties) if (dist(x, y, j.bx, j.by) < 78 || dist(x, y, j.ax, j.ay) < 78) return true;
    for (const lm of LANDMARKS) if (lm.id !== 'clock' && dist(x, y, lm.x, lm.y) < 62) return true;
    if (nearLow(x, y, 82) || nearHigh(x, y, 74)) return true;
    if (dist(x, y, 902, 2014) < 72 || dist(x, y, 820, 1916) < 78) return true;
    return false;
  };
  const tryTree = (x, y, forceKind) => {
    const e = terrain.elevAt(x, y);
    if (e < 0.695 || e > 0.875) return;
    if (treeBlocker(x, y)) return;
    const r = rand();
    const kind = forceKind || (e < 0.735 && r < 0.42 ? 'palm' : r < 0.7 ? 'pine' : 'round');
    add({ kind, x, y, scale: 0.78 + rand() * 0.5, seed: rand() * 1000, y0: y });
  };
  for (const [gx, gy, count] of groves) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = 24 + rand() * 95;
      tryTree(gx + Math.cos(a) * r, gy + Math.sin(a) * r * 0.8);
    }
  }
  for (let i = 0; i < 340; i++) {
    tryTree(80 + rand() * (WORLD.w - 160), 80 + rand() * (WORLD.h - 160));
  }

  // Ground clutter: rocks, bushes, flowers
  for (let i = 0; i < 420; i++) {
    const x = 60 + rand() * (WORLD.w - 120);
    const y = 60 + rand() * (WORLD.h - 120);
    const e = terrain.elevAt(x, y);
    if (e < 0.46 || e > 0.88) continue;
    if (nearLow(x, y, 50) || nearHigh(x, y, 40)) continue;
    if (dist(x, y, START.x, START.y) < 70) continue;
    let blocked = false;
    for (const h of houses) if (dist(x, y, h[0], h[1]) < 74) { blocked = true; break; }
    if (blocked) continue;
    const r = rand();
    if (e < 0.62) {
      if (r < 0.55) add({ kind: 'rock', x, y, scale: 0.5 + rand() * 0.8, y0: y });
      else if (r < 0.75) add({ kind: 'tuft', x, y, scale: 0.7 + rand() * 0.5, y0: y });
    } else if (r < 0.22) {
      add({ kind: 'rock', x, y, scale: 0.4 + rand() * 0.6, y0: y });
    } else if (r < 0.55) {
      add({ kind: 'bush', x, y, scale: 0.65 + rand() * 0.5, seed: rand() * 100, y0: y });
    } else if (r < 0.85) {
      add({ kind: 'flowers', x, y, scale: 0.7 + rand() * 0.6, seed: rand() * 100, y0: y });
    } else {
      add({ kind: 'tuft', x, y, scale: 0.8 + rand() * 0.6, y0: y });
    }
  }
  props.sort((a, b) => a.y0 - b.y0);

  const labels = [
    ...REGIONS.map((r) => ({ ...r, type: 'region' })),
    ...LANDMARKS.map((l) => ({ ...l, type: 'landmark' })),
  ];

  // --- progress helpers ----------------------------------------------------
  const litCount = () => state.lit.filter(Boolean).length;
  const shellCount = () => state.shellsTaken.filter(Boolean).length;
  const oilAvailable = () => state.oilTaken.filter(Boolean).length - litCount() - state.oilCarried;

  function reset() {
    state.lit = lighthouses.map(() => false);
    state.oilTaken = oils.map(() => false);
    state.shellsTaken = shells.map(() => false);
    state.oilCarried = 0;
    state.elapsed = 0;
    state.footDistance = 0;
    state.boatDistance = 0;
    state.completed = false;
    state.tideT = 0.02;
    state.visited = { low: false, high: false };
  }

  function snapshot(extra = {}) {
    return {
      v: 1,
      lit: state.lit.slice(),
      oilTaken: state.oilTaken.slice(),
      shellsTaken: state.shellsTaken.slice(),
      oilCarried: state.oilCarried,
      elapsed: state.elapsed,
      footDistance: state.footDistance,
      boatDistance: state.boatDistance,
      completed: state.completed,
      tideT: state.tideT,
      visited: { ...state.visited },
      ...extra,
    };
  }

  function restore(data) {
    if (!data || data.v !== 1) return false;
    if (Array.isArray(data.lit) && data.lit.length === lighthouses.length) state.lit = data.lit.map(Boolean);
    if (Array.isArray(data.oilTaken) && data.oilTaken.length === oils.length) state.oilTaken = data.oilTaken.map(Boolean);
    if (Array.isArray(data.shellsTaken) && data.shellsTaken.length === shells.length) state.shellsTaken = data.shellsTaken.map(Boolean);
    state.oilCarried = Number.isFinite(data.oilCarried) ? data.oilCarried : 0;
    state.elapsed = Number.isFinite(data.elapsed) ? data.elapsed : 0;
    state.footDistance = Number.isFinite(data.footDistance) ? data.footDistance : 0;
    state.boatDistance = Number.isFinite(data.boatDistance) ? data.boatDistance : 0;
    state.completed = !!data.completed;
    state.tideT = Number.isFinite(data.tideT) ? data.tideT : 0.02;
    if (data.visited) state.visited = { low: !!data.visited.low, high: !!data.visited.high };
    return true;
  }

  function save(extra) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot(extra)));
      return true;
    } catch {
      return false;
    }
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && data.v === 1 ? data : null;
    } catch {
      return null;
    }
  }

  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  }

  function applyPose(pose) {
    reset();
    for (const id of pose.lit || []) {
      const lh = lighthouses.find((l) => l.id === id);
      if (lh) state.lit[lh.index] = true;
    }
    for (const id of pose.oilTaken || []) {
      const o = oils.find((c) => c.id === id);
      if (o) state.oilTaken[o.index] = true;
    }
    for (const idx of pose.shells || []) if (state.shellsTaken[idx] !== undefined) state.shellsTaken[idx] = true;
    state.oilCarried = pose.oilCarried || 0;
    state.elapsed = pose.elapsed || 0;
    state.tideT = pose.tide ?? 0.02;
    state.completed = litCount() >= lighthouses.length;
  }

  function nearestLighthouse(x, y, r = 96) {
    let best = null;
    let bd = r;
    for (const l of lighthouses) {
      const d = dist(x, y, l.x, l.y);
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  function nearestJetty(x, y, r = 132) {
    let best = null;
    let bd = Infinity;
    for (const j of jetties) {
      const d = Math.min(dist(x, y, j.ax, j.ay), dist(x, y, j.bx, j.by));
      if (d < r && d < bd) { bd = d; best = j; }
    }
    return best;
  }

  return {
    terrain, lighthouses, oils, shells, jetties, lowRoutes, highRoutes, props, labels,
    state, reset, snapshot, restore, save, loadSave, clearSave, applyPose,
    litCount, shellCount, oilAvailable,
    nearestLighthouse, nearestJetty,
  };
}
