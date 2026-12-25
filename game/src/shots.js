// Deterministic screenshot staging (?shot=causeway|high|light|atlas).
// Each pose sets the tide, world progress, courier/skiff placement, camera and
// the wake, dust and trail a player would really have left getting there.

import { SHOT_POSES, START, TIDE } from './config.js';
import { seaForTide } from './terrain.js';

const SHOT_ZOOM = { causeway: 1.2, high: 1.18, light: 1.22, atlas: 1.08 };

function seedWalkTrail(player, x, y, facing) {
  const p = player.p;
  p.trail = [];
  for (let i = 18; i >= 1; i--) {
    const back = i * 22;
    const wiggle = Math.sin(i * 0.7) * 10;
    p.trail.push({
      x: x - Math.cos(facing) * back - Math.sin(facing) * wiggle,
      y: y - Math.sin(facing) * back + Math.cos(facing) * wiggle,
      mode: 'walk',
    });
  }
  // a little dust kicked up by the last few strides
  for (let i = 0; i < 7; i++) {
    const back = 12 + i * 9;
    player.emit({
      kind: 'dust',
      x: x - Math.cos(facing) * back + Math.sin(i * 2.1) * 9,
      y: y - Math.sin(facing) * back + Math.cos(i * 1.7) * 7 + 6,
      vx: -Math.cos(facing) * 8 + Math.sin(i) * 10,
      vy: -8 - i,
      life: 0.5 + (i % 3) * 0.15,
      max: 0.9,
      size: 3.2,
      color: 'rgba(233, 205, 160, 0.55)',
      rot: 0,
      vr: 0,
      drag: 2,
    });
  }
}

function seedBoatWake(player, x, y, facing, speed) {
  const boat = player.boat;
  boat.facing = facing;
  boat.vx = Math.cos(facing) * speed;
  boat.vy = Math.sin(facing) * speed;
  const nx = -Math.sin(facing);
  const ny = Math.cos(facing);
  for (let i = 0; i < 26; i++) {
    const back = 26 + i * 9;
    const spread = (i % 2 === 0 ? 1 : -1) * (10 + i * 1.8);
    player.emit({
      kind: 'foam',
      x: x - Math.cos(facing) * back + nx * spread,
      y: y - Math.sin(facing) * back + ny * spread,
      vx: nx * (i % 2 === 0 ? 1 : -1) * 16 - Math.cos(facing) * 12,
      vy: ny * (i % 2 === 0 ? 1 : -1) * 16 - Math.sin(facing) * 12,
      life: 0.7 + (i % 4) * 0.16,
      max: 1.2,
      size: 3.4 + (i % 3) * 1.6,
      color: 'rgba(235, 250, 248, 0.85)',
      rot: 0,
      vr: 0,
      drag: 1.5,
    });
  }
  for (let i = 0; i < 5; i++) {
    player.ring(x - Math.cos(facing) * (34 + i * 17), y - Math.sin(facing) * (34 + i * 17), 'rgba(210, 245, 240, 0.42)', 30 + i * 5, 1.05);
  }
  player.p.trail = [];
  for (let i = 16; i >= 1; i--) {
    const back = i * 24;
    player.p.trail.push({
      x: x - Math.cos(facing) * back + Math.sin(i * 0.9) * 14,
      y: y - Math.sin(facing) * back + Math.cos(i * 0.9) * 14,
      mode: 'boat',
    });
  }
}

export function buildShotScene(name, world, terrain, player) {
  const pose = SHOT_POSES[name] || SHOT_POSES.causeway;
  world.applyPose(pose);
  world.state.tideT = pose.tide;
  world.state.elapsed = pose.elapsed || 0;
  world.state.footDistance = (pose.elapsed || 0) * 96;
  world.state.boatDistance = (pose.elapsed || 0) * 54;

  const sea = seaForTide(pose.tide);
  const pp = pose.player;
  player.p.particles.length = 0;
  player.teleport(pp.x, pp.y, pp.facing, pp.mode);
  player.p.speed = pp.speed || 140;
  player.p.moving = true;
  player.p.walkPhase = 1.1;
  player.p.depth = terrain.depthAt(pp.x, pp.y, sea);
  if (pp.mode === 'boat') {
    player.p.mode = 'boat';
    player.boat.x = pp.x;
    player.boat.y = pp.y;
    player.p.x = pp.x;
    player.p.y = pp.y;
    player.p.depth = terrain.depthAt(pp.x, pp.y, sea);
    seedBoatWake(player, pp.x, pp.y, pp.facing, pp.speed || 190);
  } else {
    // leave the skiff moored at the nearest jetty anchor so it is there if the player returns
    seedWalkTrail(player, pp.x, pp.y, pp.facing);
    const j = world.jetties[0];
    player.boat.x = j.ax;
    player.boat.y = j.ay;
    player.boat.vx = 0;
    player.boat.vy = 0;
  }

  let prompt = null;
  const toasts = [];
  if (name === 'causeway') {
    toasts.push({ zh: '退潮了 · 沙脊浮出水面', en: 'LOW TIDE — THE SANDBARS ARE OUT', until: 9999, tone: 'gold' });
    prompt = { key: '≈', label: `沿海岸沙径前往沉船湾 · 跟随琥珀色路标`, sub: 'FOLLOW THE AMBER STAKE LINE NORTH TO WRECKERS’ REEF' };
  } else if (name === 'high') {
    toasts.push({ zh: '涨潮了 · 青色航道开启', en: 'HIGH TIDE — THE SEA LANES ARE OPEN', until: 9999, tone: 'cyan' });
    prompt = { key: 'F', label: '靠近栈桥可下船 · 沿航道驶向高塔岛', sub: 'SAIL THE CYAN LANE EAST TO HIGH TOWER ISLE' };
  } else if (name === 'light') {
    toasts.push({ zh: '高塔灯已点亮 · 五灯齐明', en: 'HIGH TOWER LIGHT BURNING — ALL FIVE BEACONS LIT', until: 9999, tone: 'gold' });
    prompt = { key: '★', label: '五座灯塔全部点亮 · 群岛夜航图完成', sub: 'ALL FIVE BEACONS BURN — THE ARCHIPELAGO IS CHARTED' };
  } else if (name === 'atlas') {
    toasts.push({ zh: '潮汐群岛全图', en: 'THE TIDAL ARCHIPELAGO ATLAS', until: 9999, tone: 'gold' });
  }

  return {
    pose,
    sea,
    tideT: pose.tide,
    camera: { x: pose.camera.x, y: pose.camera.y, zoom: pose.zoom || SHOT_ZOOM[name] || 1.18 },
    freshLight: pose.freshLight || null,
    atlas: !!pose.atlas,
    prompt,
    toasts,
    time: pose.elapsed || 0,
  };
}

export function defaultTitleCamera() {
  return { x: 760, y: 1500, zoom: 1 };
}

export const START_POINT = START;
export const TIDE_RANGE = TIDE;
