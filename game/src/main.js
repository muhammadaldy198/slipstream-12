// main.js — SLIPSTREAM-12 game state: menu, countdown, race, championship.
import { CIRCUITS, buildCircuit } from './tracks.js';
import { SILHOUETTES, buildField, placeGrid, updateRival, rankField, POINTS } from './cars.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  MAX_SPEED, ACCEL, BRAKE, createPlayerState, stepPlayer,
} from './physics.js';
import { createRenderer, PLAYER_Z } from './render.js';
import { drawHud, drawCountdown, drawMenu, drawResults, MENU_LAYOUT } from './hud.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const ctx = renderer.ctx;
const input = createInput(canvas);
const audio = createAudio();

const game = {
  mode: 'menu', // menu | countdown | race | results
  circuitIdx: 0, carIdx: 0, round: 0, championship: false,
  track: null, field: [], player: createPlayerState(), playerCar: null,
  countdown: 0, lightsShown: 0, message: '', messageUntil: 0,
  totals: {}, results: [], smoke: [], t: 0, paused: false,
};

function loadCircuit(idx) {
  game.circuitIdx = idx;
  game.track = buildCircuit(CIRCUITS[idx], 1234 + idx * 777);
  game.field = buildField(SILHOUETTES[game.carIdx]);
  game.playerCar = game.field[0];
  placeGrid(game.field, game.track.trackLength);
  const p = createPlayerState();
  const slot = game.field[0];
  p.position = (slot.z - PLAYER_Z + game.track.trackLength) % game.track.trackLength;
  p.total = slot.total;
  p.x = slot.offset;
  game.player = p;
  game.smoke = [];
}

function startRace(championship) {
  game.championship = championship;
  if (championship && game.mode === 'menu' && game.round === 0) game.totals = {};
  loadCircuit(championship ? game.round : game.circuitIdx);
  game.mode = 'countdown';
  game.countdown = 3.4; game.lightsShown = 0; game.paused = false;
  audio.unlock();
}

function finishRace() {
  game.results = rankField(game.field);
  game.results.forEach((car, i) => {
    game.totals[car.name] = (game.totals[car.name] || 0) + POINTS[i];
  });
  game.mode = 'results';
}

function playerRank() {
  const p = game.player;
  return 1 + game.field.filter(c => !c.isPlayer && c.total > p.total).length;
}

function stepRace(dt) {
  const racing = game.mode === 'race';
  const events = stepPlayer(game.player, input, dt, {
    track: game.track, field: game.field,
    silhouette: SILHOUETTES[game.carIdx], racing, playerZ: PLAYER_Z,
  });
  game.playerCar.total = game.player.total;
  game.playerCar.z = (game.player.position + PLAYER_Z) % game.track.trackLength;
  game.playerCar.offset = game.player.x;
  game.playerCar.speed = game.player.speed;
  for (const car of game.field) {
    if (car.isPlayer || !racing) continue;
    updateRival(car, dt, {
      track: game.track, playerTotal: game.player.total,
      raceTime: game.player.raceTime, maxSpeed: MAX_SPEED, accel: ACCEL, brake: BRAKE,
    });
  }
  if (events.includes('lap')) {
    game.message = game.player.lap === game.track.circuit.laps ? 'FINAL LAP!' : `LAP ${game.player.lap}`;
    game.messageUntil = game.t + 2.2;
  }
  if (events.includes('finish')) finishRace();
  // drift smoke puffs from the rear tires
  if (game.player.drifting || (game.player.offroad && game.player.speed > MAX_SPEED * 0.3)) {
    for (const s of [-1, 1]) {
      game.smoke.push({
        x: 640 + s * 150 - game.player.driftAngle * 90, y: 676,
        r: 12 + Math.random() * 16, life: 1,
      });
    }
  }
  for (const puff of game.smoke) { puff.y += 26 * dt; puff.r += 46 * dt; puff.life -= dt * 1.7; }
  game.smoke = game.smoke.filter(p => p.life > 0).slice(-70);
  audio.update(game.player.speed / MAX_SPEED, game.player.drifting, racing);
}

function hit(rect, x, y) { return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h; }

function stepMenu(events) {
  if (events.clicked) {
    audio.unlock();
    MENU_LAYOUT.circuitCards.forEach((card, i) => { if (hit(card, input.mouseX, input.mouseY)) game.circuitIdx = i; });
    MENU_LAYOUT.carCards.forEach((card, i) => { if (hit(card, input.mouseX, input.mouseY)) game.carIdx = i; });
    if (hit(MENU_LAYOUT.start, input.mouseX, input.mouseY)) {
      game.round = 0; game.totals = {};
      startRace(true);
    }
  }
  for (let i = 0; i < 4; i++) {
    if (events.pressed.has(`Digit${i + 1}`)) game.circuitIdx = i;
    if (events.pressed.has(`Key${'QWER'[i]}`)) game.carIdx = i;
  }
  if (events.pressed.has('Enter')) { game.round = 0; game.totals = {}; startRace(true); }
  if (events.pressed.has('KeyE')) startRace(false);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  game.t += dt;
  const events = input.consume();
  if (events.pressed.has('KeyM')) audio.toggleMute();
  if (events.pressed.has('KeyP') && (game.mode === 'race' || game.mode === 'countdown')) {
    game.paused = !game.paused;
  }

  if (game.mode === 'menu') {
    stepMenu(events);
    drawMenu(ctx, game, game.t);
    return;
  }
  if (game.mode === 'results') {
    renderer.draw(sceneState());
    drawResults(ctx, {
      results: game.results, circuit: game.track.circuit,
      round: game.round, championship: game.championship, totals: game.totals,
    });
    if (events.pressed.has('Enter') || events.clicked) {
      if (game.championship && game.round < 3) { game.round += 1; startRace(true); }
      else { game.mode = 'menu'; game.round = 0; }
    }
    return;
  }

  if (game.frozen) {
    renderer.draw(sceneState());
    drawHud(ctx, {
      track: game.track, player: game.player, field: game.field,
      rank: playerRank(), message: '',
    });
    return;
  }
  if (!game.paused) {
    if (game.mode === 'countdown') {
      game.countdown -= dt;
      const lights = Math.min(5, Math.max(0, Math.ceil((3.4 - game.countdown) / 0.55)));
      if (lights > game.lightsShown && game.countdown > 0.65) { game.lightsShown = lights; audio.beep(false); }
      if (game.countdown <= 0.65 && game.mode === 'countdown') {
        game.mode = 'race'; audio.beep(true);
        game.message = 'GO!'; game.messageUntil = game.t + 1.1;
      }
      stepRace(dt);
    } else {
      stepRace(dt);
    }
  }
  if (game.t > game.messageUntil) game.message = '';
  renderer.draw(sceneState());
  drawHud(ctx, {
    track: game.track, player: game.player, field: game.field,
    rank: playerRank(), message: game.mode === 'race' ? game.message : '',
  });
  if (game.mode === 'countdown') drawCountdown(ctx, game.lightsShown, false);
  else if (game.message === 'GO!') drawCountdown(ctx, 5, true);
  if (game.paused) {
    ctx.fillStyle = 'rgba(5,9,20,0.6)'; ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.font = '900 64px "Arial Narrow", Arial, sans-serif';
    ctx.fillText('PAUSED — P to resume', 640, 370);
  }
}

function sceneState() {
  return {
    track: game.track, player: game.player, field: game.field,
    playerCar: game.playerCar, t: game.t, smoke: game.smoke,
    braking: input.down,
  };
}

// ---- deterministic screenshot staging: real game state, posed for the camera
function stageShot(n) {
  if (n === 4) { game.mode = 'menu'; game.circuitIdx = 1; game.carIdx = 1; return; }
  const circuitFor = { 1: 0, 2: 1, 3: 2 };
  game.carIdx = n === 2 ? 1 : 0;
  loadCircuit(circuitFor[n] ?? 0);
  game.mode = 'race';
  const p = game.player;
  const L = game.track.trackLength;
  if (n === 1) {
    // Approaching the start/finish gantry on lap 2, chasing the pack at speed.
    p.total = L - 5600; p.lap = 2; p.position = (L - 5600 - PLAYER_Z + L) % L;
    p.x = -0.18; p.speed = MAX_SPEED * 0.86; p.nitro = 0.72; p.slipstream = 0.6;
    p.raceTime = 96.4; p.lastLap = 47.2; p.bestLap = 46.8; p.lapTime = 44.1;
    const gaps = [1500, 3300, 5200, -2400, -4200, -6100, -8200, -10500, -12900, -15400, -18100];
    game.field.slice(1).forEach((car, i) => {
      car.total = p.total + gaps[i];
      car.z = ((car.total % L) + L) % L;
      car.offset = [0.34, -0.42, 0.1][i] ?? (i % 2 ? 0.4 : -0.4);
      car.speed = MAX_SPEED * 0.84;
    });
  } else if (n === 2) {
    // Neon night drift, mid-corner with smoke and rivals alongside.
    const seg = game.track.segments.findIndex(s => Math.abs(s.curve) > 5);
    p.position = Math.max(0, seg * 200 - PLAYER_Z - 400);
    p.total = L * 2 + p.position; p.lap = 3; p.x = 0.34;
    p.speed = MAX_SPEED * 0.74; p.drifting = true; p.driftAngle = 0.58; p.steer = 1;
    p.nitro = 0.58; p.raceTime = 141.8; p.lastLap = 49.6; p.bestLap = 48.9;
    const gaps2 = [1500, 3400, -2600, 5600, -4800, -7200, -9800, -12400, -15200, -18100, -21200];
    game.field.slice(1).forEach((car, i) => {
      car.total = p.total + gaps2[i];
      car.z = ((car.total % L) + L) % L;
      car.offset = [0.5, -0.42, -0.6, 0.15][i] ?? 0.3;
      car.speed = MAX_SPEED * 0.76;
    });
    for (let i = 0; i < 26; i++) {
      game.smoke.push({ x: 470 + i * 9 + Math.sin(i) * 22, y: 668 - (i % 5) * 7, r: 14 + i * 1.5, life: 0.95 - i * 0.02 });
    }
  } else if (n === 3) {
    // Alpine rain: slipstreaming a rival, nitro lit.
    p.position = L * 0.42; p.total = L * 3 + p.position; p.lap = 4; p.x = 0.05;
    p.speed = MAX_SPEED * 1.04; p.nitro = 0.66; p.nitroOn = true; p.slipstream = 0.8;
    p.raceTime = 188.2; p.lastLap = 52.4; p.bestLap = 51.7;
    const gaps3 = [1250, 3600, 6100, -2800, -5400, -8100, -10900, -13800, -16800, -19900, -23100];
    game.field.slice(1).forEach((car, i) => {
      car.total = p.total + gaps3[i];
      car.z = ((car.total % L) + L) % L;
      car.offset = [0.08, -0.48, 0.44, 0.62][i] ?? -0.3;
      car.speed = MAX_SPEED * 0.9;
    });
  }
  game.playerCar.total = p.total;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) { stageShot(Number(shot)); game.frozen = Number(shot) !== 4; }
else loadCircuit(0);
requestAnimationFrame(frame);
