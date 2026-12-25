// The tide courier and the crescent skiff. Walking has a lantern-swinging bob,
// wading slows the stride, and the skiff carries momentum across the swell.
// Both leave a soft trail of dust, splashes and expanding wake rings.

import { TIDE, PLAYER, START, WORLD } from './config.js';
import { clamp, lerp, damp, angleDiff, dist, TAU } from './util.js';

const JITTER = () => (Math.random() - 0.5) * 2;

export function createPlayer(world, terrain, audio) {
  const firstJetty = world.jetties[0];
  const boat = {
    x: firstJetty.ax,
    y: firstJetty.ay,
    vx: 0,
    vy: 0,
    facing: 0.2,
    bob: 0,
    depth: 1,
    grounded: false,
  };
  const p = {
    mode: 'walk',
    x: START.x,
    y: START.y,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    walkPhase: 0,
    speed: 0,
    moving: false,
    wading: false,
    depth: -1,
    boat,
    particles: [],
    trail: [],
    stepTimer: 0,
    wakeTimer: 0,
    trailTimer: 0,
    lastSafe: { x: START.x, y: START.y },
    sway: 0,
  };

  function emit(particle) {
    if (p.particles.length > 420) p.particles.shift();
    p.particles.push(particle);
  }

  function burst(x, y, count, kind, color, opts = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = (opts.speed || 60) * (0.4 + Math.random() * 0.9);
      emit({
        kind,
        x: x + (opts.spread || 0) * JITTER(),
        y: y + (opts.spread || 0) * JITTER(),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (opts.lift || 0),
        life: (opts.life || 0.8) * (0.6 + Math.random() * 0.7),
        max: opts.life || 0.8,
        size: (opts.size || 4) * (0.5 + Math.random() * 0.8),
        color,
        rot: Math.random() * TAU,
        vr: JITTER() * 3,
        drag: opts.drag ?? 2.2,
      });
    }
  }

  function ring(x, y, color, size = 40, life = 0.9) {
    emit({ kind: 'ring', x, y, vx: 0, vy: 0, life, max: life, size, color, rot: 0, vr: 0, drag: 0 });
  }

  function updateParticles(dt) {
    const arr = p.particles;
    for (let i = arr.length - 1; i >= 0; i--) {
      const q = arr[i];
      q.life -= dt;
      if (q.life <= 0) {
        arr.splice(i, 1);
        continue;
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= Math.exp(-q.drag * dt);
      q.vy *= Math.exp(-q.drag * dt);
      q.rot += q.vr * dt;
    }
  }

  function walkAllowed(nx, ny, sea, curDepth) {
    if (nx < 26 || ny < 26 || nx > WORLD.w - 26 || ny > WORLD.h - 26) return false;
    const d = terrain.depthAt(nx, ny, sea);
    if (d <= TIDE.wade) return true;
    // if the tide rose around us, allow wading only toward shallower water
    return curDepth > TIDE.wade - 0.01 && d <= curDepth + 0.015;
  }

  function sailAllowed(nx, ny, sea, curDepth) {
    if (nx < 30 || ny < 30 || nx > WORLD.w - 30 || ny > WORLD.h - 30) return false;
    if (terrain.depthAt(nx, ny, sea) >= TIDE.draft) return true;
    return curDepth < TIDE.draft && terrain.depthAt(nx, ny, sea) > curDepth + 0.01;
  }

  function updateWalk(dt, axis, sprint, sea, events) {
    const curDepth = terrain.depthAt(p.x, p.y, sea);
    p.wading = curDepth > TIDE.wade - 0.015 && curDepth > 0.015;
    const baseSpeed = sprint ? PLAYER.sprint : PLAYER.walk;
    const factor = p.wading ? PLAYER.wadeFactor : 1;
    const targetVx = axis.x * baseSpeed * factor;
    const targetVy = axis.y * baseSpeed * factor;
    const k = 1 - Math.exp(-PLAYER.accel * dt);
    p.vx = lerp(p.vx, targetVx, k);
    p.vy = lerp(p.vy, targetVy, k);

    const steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 7));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      const nx = p.x + p.vx * sdt;
      if (walkAllowed(nx, p.y, sea, curDepth)) p.x = nx;
      else p.vx *= 0.2;
      const ny = p.y + p.vy * sdt;
      if (walkAllowed(p.x, ny, sea, curDepth)) p.y = ny;
      else p.vy *= 0.2;
    }
    p.speed = Math.hypot(p.vx, p.vy);
    p.moving = p.speed > 12;
    if (p.moving) {
      const want = Math.atan2(p.vy, p.vx);
      p.facing += angleDiff(p.facing, want) * Math.min(1, dt * 12);
      p.walkPhase += p.speed * dt * 0.052;
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = p.wading ? 0.3 : 0.24;
        if (p.wading) {
          ring(p.x, p.y + 4, 'rgba(200,240,235,0.5)', 18, 0.6);
          emit({ kind: 'foam', x: p.x + JITTER() * 8, y: p.y + 6, vx: JITTER() * 25, vy: 20 + JITTER() * 20, life: 0.5, max: 0.5, size: 2.5, color: 'rgba(220,250,245,0.85)', rot: 0, vr: 0, drag: 2.5 });
          if (Math.random() < 0.5) audio.play('splash');
        } else {
          emit({ kind: 'dust', x: p.x - Math.cos(p.facing) * 6 + JITTER() * 4, y: p.y + 8 + JITTER() * 3, vx: JITTER() * 14, vy: -JITTER() * 8, life: 0.55, max: 0.55, size: 3.4, color: 'rgba(233,205,160,0.55)', rot: 0, vr: 0, drag: 2 });
          audio.play('step');
        }
      }
    }
    p.depth = curDepth;
    if (curDepth <= 0.02 && p.moving) {
      p.lastSafe = { x: p.x, y: p.y };
    }
    // swept away when deep water overtakes the courier
    if (curDepth > TIDE.deep) {
      const spot = terrain.nearestWalkable(p.x, p.y, sea, 1600);
      if (spot) {
        burst(p.x, p.y, 12, 'foam', 'rgba(220,250,245,0.9)', { speed: 70, life: 0.7, size: 3 });
        events.push({ type: 'swept' });
        teleport(spot.x, spot.y, p.facing, 'walk');
        p.vx = 0;
        p.vy = 0;
      }
    }
  }

  function updateBoat(dt, axis, sea, events) {
    boat.bob += dt;
    const curDepth = terrain.depthAt(boat.x, boat.y, sea);
    const sailable = curDepth >= TIDE.draft;
    boat.depth = curDepth;
    const hasInput = Math.abs(axis.x) + Math.abs(axis.y) > 0.05;
    const shallow = clamp((curDepth - TIDE.draft) / 0.28, 0, 1);
    const maxSpeed = PLAYER.boat * lerp(PLAYER.boatShallow, 1, shallow);
    if (hasInput && (sailable || curDepth > 0.1)) {
      const tx = axis.x * maxSpeed;
      const ty = axis.y * maxSpeed;
      const k = 1 - Math.exp(-PLAYER.boatAccel * dt);
      boat.vx = lerp(boat.vx, tx, k);
      boat.vy = lerp(boat.vy, ty, k);
    } else {
      const drag = Math.exp(-1.35 * dt);
      boat.vx *= drag;
      boat.vy *= drag;
    }
    const sp = Math.hypot(boat.vx, boat.vy);
    if (sp > maxSpeed + 1) {
      boat.vx *= maxSpeed / sp;
      boat.vy *= maxSpeed / sp;
    }
    const steps = Math.max(1, Math.ceil((sp * dt) / 8));
    const sdt = dt / steps;
    let blocked = false;
    for (let s = 0; s < steps; s++) {
      const nx = boat.x + boat.vx * sdt;
      if (sailAllowed(nx, boat.y, sea, curDepth)) boat.x = nx;
      else { boat.vx *= 0.25; blocked = true; }
      const ny = boat.y + boat.vy * sdt;
      if (sailAllowed(boat.x, ny, sea, curDepth)) boat.y = ny;
      else { boat.vy *= 0.25; blocked = true; }
    }
    boat.grounded = !sailable;
    p.x = boat.x;
    p.y = boat.y;
    p.vx = boat.vx;
    p.vy = boat.vy;
    p.speed = Math.hypot(boat.vx, boat.vy);
    p.moving = p.speed > 18;
    p.depth = curDepth;
    p.wading = false;
    if (p.speed > 24) {
      const want = Math.atan2(boat.vy, boat.vx);
      boat.facing += angleDiff(boat.facing, want) * Math.min(1, dt * PLAYER.boatTurn);
      p.facing = boat.facing;
      p.wakeTimer -= dt;
      if (p.wakeTimer <= 0) {
        p.wakeTimer = 0.085;
        const bx = boat.x - Math.cos(boat.facing) * 22;
        const by = boat.y - Math.sin(boat.facing) * 22;
        const nx = -Math.sin(boat.facing);
        const ny = Math.cos(boat.facing);
        for (const side of [-1, 1]) {
          emit({ kind: 'foam', x: bx + nx * side * 10, y: by + ny * side * 10, vx: nx * side * 32 + JITTER() * 12 - Math.cos(boat.facing) * 20, vy: ny * side * 32 + JITTER() * 12 - Math.sin(boat.facing) * 20, life: 0.85, max: 0.85, size: 3.6 + Math.random() * 3, color: 'rgba(235,250,248,0.85)', rot: 0, vr: 0, drag: 1.6 });
        }
        if (Math.random() < 0.45) {
          ring(bx, by, 'rgba(210,245,240,0.42)', 28 + p.speed * 0.05, 0.85);
        }
        if (Math.random() < 0.2) audio.play('wake');
      }
    } else {
      p.wakeTimer = 0;
    }
    if (blocked && hasInput && Math.random() < 0.08) {
      emit({ kind: 'foam', x: boat.x + JITTER() * 12, y: boat.y + JITTER() * 12, vx: 0, vy: 0, life: 0.6, max: 0.6, size: 3, color: 'rgba(240,250,245,0.7)', rot: 0, vr: 0, drag: 2 });
    }
  }

  function update(dt, input, sea, events) {
    const axis = input.axis();
    const sprint = input.isDown('ShiftLeft', 'ShiftRight');
    if (p.mode === 'walk') updateWalk(dt, axis, sprint, sea, events);
    else updateBoat(dt, axis, sea, events);

    p.showBoat = p.mode === 'walk';
    boat.bob = boat.bob;
    if (p.mode === 'walk') {
      boat.bob += dt * 0.6;
      // boat is drawn as a floating object at its mooring
    }

    p.trailTimer -= dt;
    if (p.trailTimer <= 0) {
      p.trailTimer = 0.4;
      const last = p.trail[p.trail.length - 1];
      if (!last || dist(last.x, last.y, p.x, p.y) > 26) {
        p.trail.push({ x: p.x, y: p.y, mode: p.mode });
        if (p.trail.length > 140) p.trail.shift();
      }
    }
    updateParticles(dt);
  }

  function teleport(x, y, facing, mode) {
    p.mode = mode || p.mode;
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    if (typeof facing === 'number') p.facing = facing;
    if (p.mode === 'boat') {
      boat.x = x;
      boat.y = y;
      boat.vx = 0;
      boat.vy = 0;
      boat.facing = p.facing;
    }
  }

  function board(jetty) {
    if (jetty) {
      const near = dist(boat.x, boat.y, jetty.ax, jetty.ay) < 150;
      if (!near) {
        boat.x = jetty.ax;
        boat.y = jetty.ay;
        boat.vx = 0;
        boat.vy = 0;
        const from = { x: p.x, y: p.y };
        boat.facing = Math.atan2(jetty.ay - jetty.by, jetty.ax - jetty.bx);
        ring(from.x, from.y, 'rgba(160,235,230,0.5)', 30, 0.7);
      }
    }
    p.mode = 'boat';
    p.x = boat.x;
    p.y = boat.y;
    p.vx = 0;
    p.vy = 0;
    p.wading = false;
    ring(boat.x, boat.y, 'rgba(235,250,245,0.6)', 42, 0.9);
    burst(boat.x, boat.y, 6, 'foam', 'rgba(235,250,245,0.85)', { speed: 34, life: 0.6, size: 3 });
    audio.play('board');
  }

  function land(sea, jetty) {
    let spot = null;
    if (jetty) {
      spot = terrain.nearestWalkable(jetty.bx, jetty.by, sea, 220);
      if (!spot) spot = terrain.nearestWalkable(jetty.ax, jetty.ay, sea, 320);
    }
    if (!spot) spot = terrain.nearestWalkable(boat.x, boat.y, sea, 190);
    if (!spot && boat.grounded) spot = terrain.nearestWalkable(boat.x, boat.y, sea, 1600);
    if (!spot) return false;
    ring(boat.x, boat.y, 'rgba(235,250,245,0.6)', 36, 0.8);
    p.mode = 'walk';
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 26 * Math.cos(boat.facing);
    p.vy = 26 * Math.sin(boat.facing);
    audio.play('splash');
    return true;
  }

  function nearBoat(x, y, r = 105) {
    return dist(x, y, boat.x, boat.y) < r;
  }

  // Auto pickups: shells and amber oil cans are gathered by touch.
  function collect(events) {
    if (p.mode !== 'walk') return;
    for (const s of world.shells) {
      if (!s.taken && dist(p.x, p.y, s.x, s.y) < 36) {
        s.taken = true;
        world.state.shellsTaken[s.index] = true;
        burst(s.x, s.y - 4, 9, 'sparkle', 'rgba(255,225,180,0.95)', { speed: 55, life: 0.8, size: 3, lift: 30 });
        ring(s.x, s.y, 'rgba(255,220,170,0.55)', 26, 0.7);
        audio.play('shell');
        events.push({ type: 'shell', target: s });
      }
    }
    for (const o of world.oils) {
      if (!o.taken && dist(p.x, p.y, o.x, o.y) < 42) {
        o.taken = true;
        world.state.oilTaken[o.index] = true;
        world.state.oilCarried += 1;
        burst(o.x, o.y - 6, 10, 'sparkle', 'rgba(255,190,90,0.95)', { speed: 46, life: 0.75, size: 3.4, lift: 40 });
        ring(o.x, o.y, 'rgba(255,190,90,0.55)', 30, 0.8);
        audio.play('oil');
        events.push({ type: 'oil', target: o });
      }
    }
  }

  function interactAction(sea) {
    if (p.mode === 'boat') {
      const jetty = world.nearestJetty(boat.x, boat.y, 140);
      if (jetty) return { type: 'land', jetty, label: `靠岸下船 · ${jetty.name}`, sub: 'LAND AT THE JETTY' };
      if (terrain.nearestWalkable(boat.x, boat.y, sea, 150)) return { type: 'land', jetty: null, label: '靠岸下船', sub: 'STEP ASHORE' };
      if (boat.grounded) return { type: 'land', jetty: null, label: '搁浅拖舟上岸', sub: 'BEACH THE SKIFF' };
      return null;
    }
    const lh = world.nearestLighthouse(p.x, p.y, 104);
    if (lh && !lh.lit) {
      if (world.state.oilCarried > 0) return { type: 'deliver', lh, label: `点亮灯塔 · ${lh.name}`, sub: 'F — POUR THE LAMP OIL' };
      return { type: 'needOil', lh, label: `${lh.name} 需要灯油`, sub: 'FIND AN AMBER OIL CAN' };
    }
    const jetty = world.nearestJetty(p.x, p.y, 132);
    if (jetty) {
      return { type: 'board', jetty, label: nearBoat(p.x, p.y, 150) ? '登上月牙舟' : `月牙舟靠岸 · ${jetty.name}`, sub: 'F — SET SAIL' };
    }
    if (nearBoat(p.x, p.y, 105)) return { type: 'board', jetty: null, label: '登上月牙舟', sub: 'F — SET SAIL' };
    return null;
  }

  function addTrailPoint() {
    p.trail.push({ x: p.x, y: p.y, mode: p.mode });
    if (p.trail.length > 140) p.trail.shift();
  }

  return { p, boat, update, teleport, board, land, nearBoat, collect, interactAction, burst, ring, emit, updateParticles, addTrailPoint };
}
