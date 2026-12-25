// Boot and the one loop. Title screen -> the tide courier's watch -> all five
// beacons lit. Input is read each frame, the world advances in fixed 1/60 s
// steps, the moon dial is drag-driven, and the renderer and HUD paint the rest.
//
// ?shot=causeway|high|light|atlas stages that screenshot pose instead of running.

import {
  WORLD, TIDE, START, PLAYER, REGIONS, LIGHTHOUSES,
} from './config.js';
import { createTerrain, seaForTide } from './terrain.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer, VIEW_W, VIEW_H } from './render.js';
import { createHud, MOON, yToTide } from './hud.js';
import { buildShotScene } from './shots.js';
import { clamp, damp, formatTime, TAU } from './util.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.12;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const s = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.round(VIEW_W * s)}px`;
  canvas.style.height = `${Math.round(VIEW_H * s)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

function logicalPoint(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * VIEW_W,
    y: ((e.clientY - r.top) / r.height) * VIEW_H,
  };
}

const terrain = createTerrain();
const world = createWorld(terrain);
const audio = createAudio();
const player = createPlayer(world, terrain, audio);
const renderer = createRenderer(canvas, terrain);
const hud = createHud(terrain);
const input = createInput();

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function regionAt(x, y) {
  let best = null;
  let bestScore = Infinity;
  for (const r of REGIONS) {
    const d = Math.hypot(x - r.x, y - r.y);
    if (d < r.r * 1.45 && d < bestScore) { bestScore = d; best = r.id; }
  }
  return best || 'bay';
}

// ------------------------------------------------------------ screenshot mode

function runShot(name) {
  const scene = buildShotScene(name, world, terrain, player);
  const ui = {
    world, terrain, player, sea: scene.sea, tideT: scene.tideT, time: scene.time,
    camera: scene.camera, prompt: scene.prompt, toasts: scene.toasts,
    region: regionAt(player.p.x, player.p.y), freshLight: scene.freshLight,
    atlas: scene.atlas, screen: 'play', muted: false,
  };
  if (name === 'atlas') ui.region = null;
  let painted = 0;
  function paint() {
    ui.time = scene.time;
    renderer.drawScene({
      world, player, sea: scene.sea, time: scene.time, camera: scene.camera,
      freshLight: scene.freshLight, atlasFocus: scene.atlas,
    });
    hud.draw(renderer.ctx, ui);
    painted++;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// ------------------------------------------------------------ game mode

function runGame() {
  let screen = 'title';
  let time = 0;
  let tideT = 0.32;
  let targetTide = 0.32;
  let sea = seaForTide(tideT);
  let camera = { x: 860, y: 1560, zoom: 0.94 };
  let atlas = false;
  let muted = false;
  let dragging = false;
  let toasts = [];
  let freshLight = null;
  let freshUntil = 0;
  let region = 'village';
  let prompt = null;
  let lastTideLabel = '';
  let saveTimer = 0;
  let completionShown = false;
  let audioTouched = false;
  let accumulator = 0;
  let last = performance.now();


  function touchAudio() {
    if (audioTouched) return;
    audioTouched = true;
    audio.start();
  }

  function addToast(zh, en, tone = 'cream', seconds = 3.2) {
    toasts.push({ zh, en, tone, until: time + seconds });
    if (toasts.length > 6) toasts.shift();
    announce(`${zh}${en ? `. ${en}` : ''}`);
  }

  function setTideFromPointer(pt) {
    targetTide = yToTide(pt.y);
  }

  function beginWatch(continueSaved) {
    audio.start();
    audio.play('start');
    if (continueSaved) {
      const data = world.loadSave();
      if (data && world.restore(data)) {
        tideT = targetTide = clamp01(data.tideT ?? 0.32);
        sea = seaForTide(tideT);
        player.teleport(data.px ?? START.x, data.py ?? START.y, data.facing ?? -Math.PI / 2, data.mode === 'boat' ? 'boat' : 'walk');
        if (data.mode === 'boat') {
          player.boat.x = data.px ?? player.boat.x;
          player.boat.y = data.py ?? player.boat.y;
        }
        if (data.boatX !== undefined && data.mode !== 'boat') {
          player.boat.x = data.boatX;
          player.boat.y = data.boatY;
        }
        addToast('继续潮汐钟的航行', 'RESUMING THE WATCH', 'gold', 3);
      } else {
        resetExpedition();
      }
    } else {
      world.reset();
      resetExpedition();
      addToast('潮汐钟开始走动 · 去点亮五座灯塔', 'THE TIDE CLOCK IS RUNNING — LIGHT THE FIVE BEACONS', 'gold', 4);
    }
    player.p.particles.length = 0;
    player.p.trail.length = 0;
    camera = { x: player.p.x, y: player.p.y, zoom: 1.12 };
    screen = 'play';
    atlas = false;
    announce('正在游玩：拖动月亮改变潮汐，给五座灯塔送灯油。');
  }

  function resetExpedition() {
    world.reset();
    tideT = targetTide = 0.3;
    sea = seaForTide(tideT);
    player.p.particles.length = 0;
    player.p.trail.length = 0;
    player.teleport(START.x, START.y, -Math.PI / 2, 'walk');
    player.boat.x = world.jetties[0].ax;
    player.boat.y = world.jetties[0].ay;
    freshLight = null;
    completionShown = false;
  }

  function resetToTitle() {
    world.clearSave();
    world.reset();
    resetExpedition();
    screen = 'title';
    atlas = false;
    toasts = [];
    prompt = null;
    announce('已回到标题。按 Enter 或点击开始。');
  }

  function newExpedition() {
    world.clearSave();
    world.reset();
    resetExpedition();
    screen = 'play';
    atlas = false;
    addToast('重新启程 · 潮汐钟归零', 'A FRESH WATCH — THE TIDE CLOCK RESETS', 'gold', 3.2);
    announce('新的一轮开始。');
  }

  function doInteract() {
    const action = player.interactAction(sea);
    if (!action) return;
    if (action.type === 'deliver') {
      const lh = action.lh;
      world.state.oilCarried -= 1;
      world.state.lit[lh.index] = true;
      freshLight = lh.id;
      freshUntil = time + 6;
      player.burst(lh.x, lh.y - 30, 16, 'sparkle', 'rgba(255, 226, 150, 0.95)', { speed: 64, life: 1.1, size: 3.2, lift: 46 });
      player.ring(lh.x, lh.y, 'rgba(255, 220, 140, 0.7)', 70, 1.2);
      audio.play('deliver');
      addToast(`${lh.name} 已点亮`, `${lh.en} IS BURNING · ${world.litCount()}/5`, 'gold', 3.6);
      if (world.litCount() >= world.lighthouses.length && !world.state.completed) {
        world.state.completed = true;
        completionShown = true;
        audio.play('complete');
        addToast('五灯齐明 · 群岛夜航图完成', 'ALL FIVE LIGHTS BURN', 'gold', 5);
        screen = 'complete';
      }
      saveNow();
    } else if (action.type === 'needOil') {
      addToast(`${action.lh.name} 需要灯油`, 'FIND AN AMBER OIL CAN — THEY GLOW BY THE PATHS', 'amber', 2.8);
      audio.play('click');
    } else if (action.type === 'board') {
      player.board(action.jetty);
      addToast('登上月牙舟', 'BOARDED THE CRESCENT SKIFF — DRAG THE MOON TO RAISE THE TIDE', 'cyan', 3.2);
    } else if (action.type === 'land') {
      const ok = player.land(sea, action.jetty);
      if (ok) {
        addToast('靠岸下船', 'ASHORE — THE SKIFF WAITS AT THE JETTY', 'cream', 2.6);
      } else {
        addToast('这里无法靠岸', 'NO LANDING HERE — FIND A JETTY OR SHALLOWS', 'amber', 2.4);
      }
    }
  }

  function saveNow() {
    world.state.tideT = tideT;
    world.save({
      px: player.p.x, py: player.p.y, mode: player.p.mode, facing: player.p.facing,
      boatX: player.boat.x, boatY: player.boat.y,
    });
  }

  function handleEvent(ev) {
    if (ev.type === 'shell') {
      addToast(`拾获贝壳 · ${world.shellCount()}/${world.shells.length}`, 'A SHELL FOR THE ATLAS', 'cream', 2.4);
      if (world.shellCount() >= world.shells.length) {
        addToast('十四枚贝壳集齐 · 图志圆满', 'ALL FOURTEEN SHELLS FOUND', 'gold', 4);
      }
    } else if (ev.type === 'oil') {
      addToast(`拿到灯油 × ${world.state.oilCarried}`, 'AMBER LAMP OIL STOWED IN THE SATCHEL', 'amber', 2.6);
    } else if (ev.type === 'swept') {
      audio.play('swept');
      addToast('潮水漫过沙脊 · 被冲回岸边', 'SWEPT ASHORE BY THE RISING TIDE', 'amber', 3.2);
    }
  }

  function stepPlay(dt) {
    // tide eases toward the moon's dial position
    const prevTide = tideT;
    tideT = damp(tideT, targetTide, 3.4, dt);
    sea = seaForTide(tideT);
    world.state.tideT = tideT;
    const label = tideT <= TIDE.lowCut ? 'low' : tideT >= TIDE.highCut ? 'high' : 'slack';
    if (label !== lastTideLabel) {
      if (lastTideLabel !== '') {
        if (label === 'low') addToast('退潮 · 沙径浮现', 'LOW TIDE — CAUSEWAYS RISE FROM THE SEA', 'gold', 2.8);
        else if (label === 'high') addToast('涨潮 · 航道开启', 'HIGH TIDE — THE SEA LANES OPEN', 'cyan', 2.8);
        else addToast('潮平 · 海陆将替', 'SLACK TIDE — THE WATER TURNS', 'cream', 2.2);
      }
      lastTideLabel = label;
    }
    if (Math.abs(tideT - prevTide) > 0.004 && Math.random() < 0.08) audio.play('tide');

    const events = [];
    player.update(dt, input, sea, events);
    player.collect(events);
    for (const ev of events) handleEvent(ev);

    world.state.elapsed += dt;
    if (player.p.mode === 'boat') world.state.boatDistance += player.p.speed * dt;
    else world.state.footDistance += player.p.speed * dt;

    region = regionAt(player.p.x, player.p.y);
    prompt = player.interactAction(sea);
    if (freshLight && time > freshUntil) freshLight = null;

    // camera follows the courier or skiff with a little facing lead
    const lead = player.p.mode === 'boat' ? 120 : player.p.moving ? 70 : 0;
    const tx = player.p.x + Math.cos(player.p.facing) * lead;
    const ty = player.p.y + Math.sin(player.p.facing) * lead;
    camera.x = damp(camera.x, tx, 3.6, dt);
    camera.y = damp(camera.y, ty, 3.6, dt);
    camera.zoom = 1.12;
    const hw = VIEW_W / 2 / camera.zoom;
    const hh = VIEW_H / 2 / camera.zoom;
    camera.x = clamp(camera.x, hw, WORLD.w - hw);
    camera.y = clamp(camera.y, hh, WORLD.h - hh);

    saveTimer -= dt;
    if (saveTimer <= 0) {
      saveTimer = 5;
      saveNow();
    }
  }

  function updateUI() {
    if (screen === 'title') {
      camera.x = 860 + Math.sin(time * 0.07) * 70;
      camera.y = 1560 + Math.cos(time * 0.05) * 30;
      camera.zoom = 0.94;
      const tTide = 0.4 + 0.22 * Math.sin(time * 0.12);
      return {
        world, terrain, player, sea: seaForTide(tTide), tideT: tTide, time, camera,
        prompt: null, toasts: [], region: null, freshLight: null, atlas: false, screen: 'title', muted,
      };
    }
    return {
      world, terrain, player, sea, tideT, time, camera,
      prompt: atlas ? null : prompt, toasts, region, freshLight, atlas, screen, muted,
    };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;

    // --- key edges
    if (input.consume('KeyM')) {
      touchAudio();
      muted = audio.toggleMuted();
      addToast(muted ? '声音已关闭' : '声音已开启', muted ? 'SOUND OFF' : 'SOUND ON', 'cream', 1.6);
    }
    if (screen === 'title') {
      if (input.consume('Enter') || input.consume('Space')) beginWatch(!!world.loadSave());
    } else if (screen === 'play') {
      if (input.consume('KeyF')) doInteract();
      if (input.consume('Tab') || input.consume('KeyQ')) {
        atlas = !atlas;
        audio.play('page');
      }
      if (input.consume('KeyP') || input.consume('Escape')) {
        if (atlas) atlas = false;
        else { screen = 'paused'; announce('已暂停。'); }
      }
    } else if (screen === 'paused') {
      if (input.consume('KeyP') || input.consume('Escape') || input.consume('Enter')) {
        screen = 'play';
        announce('继续游玩。');
      }
      if (input.consume('KeyR')) resetToTitle();
      if (input.consume('Tab')) atlas = !atlas;
    } else if (screen === 'complete') {
      if (input.consume('Enter') || input.consume('Space') || input.consume('KeyP') || input.consume('Escape')) {
        screen = 'play';
        completionShown = false;
        audio.play('click');
        announce('继续在群岛上漫游。');
      }
      if (input.consume('KeyR')) newExpedition();
      if (input.consume('Tab')) atlas = !atlas;
    }

    if (screen === 'play' && !atlas) {
      accumulator += dt;
      let guard = 0;
      while (accumulator >= STEP && guard++ < 6) {
        stepPlay(STEP);
        accumulator -= STEP;
      }
      if (guard >= 6) accumulator = 0;
    } else {
      accumulator = 0;
      if (screen === 'paused') player.updateParticles(dt);
    }
    if (screen === 'title') {
      // gentle ambient particles on the title sea
      player.updateParticles(dt);
    }

    const ui = updateUI();
    renderer.drawScene({
      world, player, sea: ui.sea, time: ui.time, camera: ui.camera,
      freshLight: ui.freshLight, atlasFocus: ui.atlas,
    });
    hud.draw(renderer.ctx, ui);
    input.endFrame();
  }

  // --- pointer: drag the moon, or click to begin / continue
  canvas.addEventListener('pointerdown', (e) => {
    touchAudio();
    const pt = logicalPoint(e);
    if (screen === 'title') {
      beginWatch(!!world.loadSave());
      return;
    }
    if (screen === 'complete') {
      screen = 'play';
      completionShown = false;
      return;
    }
    if (screen !== 'play' || atlas) return;
    if (pt.x >= MOON.hitX0 && pt.x <= MOON.hitX1 && pt.y >= MOON.hitY0 && pt.y <= MOON.hitY1) {
      dragging = true;
      canvas.setPointerCapture?.(e.pointerId);
      setTideFromPointer(pt);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const pt = logicalPoint(e);
    if (dragging && screen === 'play' && !atlas) {
      setTideFromPointer(pt);
    }
    const overMoon = pt.x >= MOON.hitX0 && pt.x <= MOON.hitX1 && pt.y >= MOON.hitY0 && pt.y <= MOON.hitY1;
    canvas.style.cursor = dragging ? 'grabbing' : overMoon && screen === 'play' ? 'grab' : screen === 'title' || screen === 'complete' ? 'pointer' : 'default';
  });
  const endDrag = (e) => {
    if (dragging) {
      dragging = false;
      canvas.releasePointerCapture?.(e.pointerId);
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (e) => {
    if (screen === 'play' && !atlas) {
      const pt = logicalPoint(e);
      if (pt.x >= MOON.hitX0 && pt.x <= MOON.hitX1) {
        e.preventDefault();
        targetTide = clamp(targetTide - Math.sign(e.deltaY) * 0.04, 0, 1);
      }
    }
  }, { passive: false });

  // first gesture anywhere wakes WebAudio
  window.addEventListener('keydown', () => touchAudio(), { once: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      saveNow();
    }
  });

  announce('TIDEBOUND ATLAS. Drag the moon to change the tide. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

if (shot) runShot(shot);
else runGame();
