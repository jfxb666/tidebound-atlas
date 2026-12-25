// Headless map validation: checks low-tide foot access, high-tide sea lanes,
// and that the tide really switches the two route networks.
import { createTerrain, seaForTide } from '../game/src/terrain.js';
import { TIDE, START, LIGHTHOUSES, OIL_CANS, SHELLS, JETTIES, LOW_ROUTES, HIGH_ROUTES, WORLD } from '../game/src/config.js';

const T = createTerrain();
const STEP = 8;
const cols = Math.floor(WORLD.w / STEP);
const rows = Math.floor(WORLD.h / STEP);

function flood(sea, kind, sx, sy) {
  const seen = new Uint8Array(cols * rows);
  const queue = [];
  const ok = (x, y) => (kind === 'walk' ? T.isWalkable(x, y, sea) : T.isSailable(x, y, sea));
  // snap start to nearest valid
  let start = null;
  for (let r = 0; r < 40 && !start; r++) {
    for (let dy = -r; dy <= r && !start; dy++) {
      for (let dx = -r; dx <= r && !start; dx++) {
        const x = sx + dx * STEP * 2;
        const y = sy + dy * STEP * 2;
        if (ok(x, y)) start = { x, y };
      }
    }
  }
  if (!start) return { seen, count: 0, reached: () => false };
  const si = Math.floor(start.x / STEP);
  const sj = Math.floor(start.y / STEP);
  queue.push(si, sj);
  seen[sj * cols + si] = 1;
  let count = 0;
  for (let qi = 0; qi < queue.length; qi += 2) {
    const i = queue[qi];
    const j = queue[qi + 1];
    count++;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const nk = nj * cols + ni;
      if (seen[nk]) continue;
      if (!ok((ni + 0.5) * STEP, (nj + 0.5) * STEP)) continue;
      seen[nk] = 1;
      queue.push(ni, nj);
    }
  }
  return { seen, count, reached: (x, y) => {
    // accept if any cell within radius is walkable & reached
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const i = Math.floor(x / STEP) + dx;
      const j = Math.floor(y / STEP) + dy;
      if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
      if (seen[j * cols + i] && ok((i + 0.5) * STEP, (j + 0.5) * STEP)) return true;
    }
    return false;
  } };
}

const low = seaForTide(0);
const high = seaForTide(1);
const mid = seaForTide(0.5);
console.log('sea levels', { low, mid, high });

let failures = 0;
const fail = (m) => { failures++; console.log('  FAIL', m); };

// --- LOW TIDE: foot network from START ------------------------------------
const lowWalk = flood(low, 'walk', START.x, START.y);
console.log('low-tide walkable cells reached from start:', lowWalk.count);
for (const lh of LIGHTHOUSES) if (!lowWalk.reached(lh.x, lh.y)) fail(`low tide foot: lighthouse ${lh.id} unreachable`);
for (const o of OIL_CANS) if (!lowWalk.reached(o.x, o.y)) fail(`low tide foot: oil ${o.id} unreachable at (${o.x},${o.y}) elev=${T.elevAt(o.x,o.y).toFixed(3)}`);
for (let i = 0; i < SHELLS.length; i++) if (!lowWalk.reached(SHELLS[i].x, SHELLS[i].y)) fail(`low tide foot: shell #${i} unreachable (${SHELLS[i].x},${SHELLS[i].y}) elev=${T.elevAt(SHELLS[i].x,SHELLS[i].y).toFixed(3)}`);

// --- HIGH TIDE: foot should NOT cross the causeways ------------------------
const highWalk = flood(high, 'walk', START.x, START.y);
console.log('high-tide walkable cells reached from start:', highWalk.count);
const awayHigh = ['wreck', 'mirror', 'tower', 'cape'].filter((id) => {
  const lh = LIGHTHOUSES.find((l) => l.id === id);
  return highWalk.reached(lh.x, lh.y);
});
if (awayHigh.length) fail(`high tide foot should be cut off from ${awayHigh.join(',')} (reached on foot)`);

// check causeway depths at high & mid
for (const r of T.lowRoutes) {
  let maxDepth = 0;
  let minHigh = 9;
  for (const p of r.pts) {
    const el = T.elevAt(p.x, p.y);
    maxDepth = Math.max(maxDepth, high - el);
    minHigh = Math.min(minHigh, high - el);
  }
  const midSub = r.pts.some((p) => mid - T.elevAt(p.x, p.y) > TIDE.wade);
  console.log(`  causeway ${r.id.padEnd(3)} high depth min=${minHigh.toFixed(2)} max=${maxDepth.toFixed(2)} midBlocked=${midSub}`);
  const me = T.elevAt(r.pts[Math.floor(r.pts.length / 2)].x, r.pts[Math.floor(r.pts.length / 2)].y);
  if (!(me > 0.38 && me < 0.47)) fail(`causeway ${r.id} midpoint not in intertidal band: elev=${me.toFixed(3)}`);
}

// --- HIGH TIDE: sailing network from J1 anchor ------------------------------
let highSail = flood(high, 'sail', JETTIES[0].ax, JETTIES[0].ay);
console.log('high-tide sailable cells reached from start:', highSail.count);
for (const j of JETTIES) {
  const sail = T.isSailable(j.ax, j.ay, high);
  const lhNear = LIGHTHOUSES.slice().sort((a, b) => Math.hypot(a.x - j.bx, a.y - j.by) - Math.hypot(b.x - j.bx, b.y - j.by))[0];
  console.log(`  jetty ${j.id.padEnd(6)} anchor sail=${sail} reached=${highSail.reached(j.ax, j.ay)} baseElev=${T.elevAt(j.bx, j.by).toFixed(2)} anchorDepthHigh=${T.depthAt(j.ax, j.ay, high).toFixed(2)}`);
  if (!sail || !highSail.reached(j.ax, j.ay)) fail(`high tide sail: jetty ${j.id} anchor unreachable`);
  // lighthouse walkable from jetty base at high tide
  const fromJetty = flood(high, 'walk', j.bx, j.by);
  if (lhNear.id !== 'pierhead' && lhNear.id === LIGHTHOUSES.slice().sort((a, b) => Math.hypot(a.x - j.bx, a.y - j.by) - Math.hypot(b.x - j.bx, b.y - j.by))[0].id) {
    if (!fromJetty.reached(lhNear.x, lhNear.y)) fail(`high tide foot: lighthouse ${lhNear.id} unreachable from jetty ${j.id}`);
  }
}
// low-tide boating should be impossible
let lowSailCount = 0;
for (let j = 0; j < rows; j += 4) for (let i = 0; i < cols; i += 4) if (T.isSailable((i + 0.5) * STEP, (j + 0.5) * STEP, low)) lowSailCount++;
console.log('low-tide sailable sample cells:', lowSailCount);
if (lowSailCount > 40) fail('low tide still broadly sailable');
// high routes should be sailable along their centre lines
for (const r of T.highRoutes) {
  let bad = 0;
  for (const p of r.pts) if (high - T.elevAt(p.x, p.y) < TIDE.draft) bad++;
  console.log(`  lane ${r.id} points=${r.pts.length} notSailable=${bad} minDepth=${Math.min(...r.pts.map((p) => high - T.elevAt(p.x, p.y))).toFixed(2)}`);
  if (bad) fail(`lane ${r.id} has ${bad} points too shallow at high tide`);
}

const highish = seaForTide(0.62);
const hiWalk = flood(highish, 'walk', START.x, START.y);
const isolated = ['mirror', 'cape'].filter((id) => hiWalk.reached(LIGHTHOUSES.find((l) => l.id === id).x, LIGHTHOUSES.find((l) => l.id === id).y));
if (isolated.length) fail(`at t=0.62 foot still reaches ${isolated.join(',')}`);
console.log('t=0.62 high-tide foot cut-off check:', isolated.length ? 'BAD' : 'ok');

// marker elevations
console.log('lighthouse ground:', LIGHTHOUSES.map((l) => `${l.id}=${T.elevAt(l.x, l.y).toFixed(2)}`).join(' '));
console.log('oil ground:', OIL_CANS.map((o) => `${o.id}=${T.elevAt(o.x, o.y).toFixed(2)}`).join(' '));
console.log(failures ? `\n${failures} FAILURES` : '\nALL MAP CHECKS PASSED');
process.exit(failures ? 1 : 0);
