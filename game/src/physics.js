// physics.js — player dynamics: braking zones, drift, slipstream, nitro.
import { SEG_LEN, segmentAt } from './tracks.js';

export const MAX_SPEED = SEG_LEN * 60; // 12,000 units/s ≈ 312 km/h on the dash
export const ACCEL = MAX_SPEED / 4.6;
export const BRAKE = -MAX_SPEED * 0.92;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -MAX_SPEED / 1.15;
export const OFFROAD_LIMIT = MAX_SPEED / 4;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const overlap = (x1, w1, x2, w2) => Math.abs(x1 - x2) < (w1 + w2) / 2;

export function createPlayerState() {
  return {
    x: 0, speed: 0, position: 0, total: 0, lap: 1,
    steer: 0, driftAngle: 0, drifting: false, nitro: 0.45, nitroOn: false,
    slipstream: 0, offroad: false, shake: 0, lapTime: 0, lastLap: 0, bestLap: 0,
    raceTime: 0, finished: false,
  };
}

// One fixed step of the player's car. Returns events for HUD/audio feedback.
export function stepPlayer(p, input, dt, ctx) {
  const { track, field, silhouette, racing } = ctx;
  const events = [];
  const playerZ = ctx.playerZ;
  const seg = segmentAt(track, p.position + playerZ);
  const speedRatio = p.speed / MAX_SPEED;
  const grip = track.circuit.grip * silhouette.grip;

  const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  p.steer += (steerInput - p.steer) * Math.min(1, dt * 10);
  const dx = dt * 2.35 * grip * (0.35 + 0.65 * Math.min(1, speedRatio * 1.6));

  p.drifting = racing && input.drift && steerInput !== 0 && speedRatio > 0.42;
  if (p.drifting) {
    p.driftAngle += (steerInput * 0.62 - p.driftAngle) * Math.min(1, dt * 6);
    p.x += steerInput * dx * 1.55;
    p.nitro = clamp(p.nitro + dt * 0.16, 0, 1);
    p.speed += DECEL * 0.34 * dt;
  } else {
    p.driftAngle += (0 - p.driftAngle) * Math.min(1, dt * 7);
    p.x += steerInput * dx;
  }
  // Centrifugal push: fast corners throw you wide unless you brake early.
  p.x -= dx * speedRatio * seg.curve * 0.31 / grip;

  // Slipstream: sit in a rival's wake to charge nitro, then slingshot past.
  p.slipstream = 0;
  for (const rival of field) {
    if (rival.isPlayer) continue;
    let dz = rival.z - ((p.position + playerZ) % track.trackLength);
    if (dz < -track.trackLength / 2) dz += track.trackLength;
    if (dz > 260 && dz < 1500 && Math.abs(rival.offset - p.x) < 0.34 && speedRatio > 0.5) {
      p.slipstream = 1 - (dz - 260) / 1240;
      p.nitro = clamp(p.nitro + dt * 0.22 * p.slipstream, 0, 1);
    }
    if (Math.abs(dz) < 320 && overlap(p.x, 0.62, rival.offset, 0.62) && p.speed > rival.speed) {
      p.speed = Math.max(rival.speed * 0.92, p.speed - MAX_SPEED * 0.22);
      p.shake = Math.max(p.shake, 0.35);
      p.x += (p.x < rival.offset ? -1 : 1) * dt * 1.4;
      events.push('contact');
    }
  }

  // The wake also pulls: a small draft tow while the slipstream holds.
  if (racing && p.slipstream > 0.15 && input.up) {
    p.speed += ACCEL * 0.22 * p.slipstream * dt;
  }
  p.nitroOn = racing && input.nitro && p.nitro > 0.01 && speedRatio > 0.3;
  if (p.nitroOn) p.nitro = clamp(p.nitro - dt * 0.3, 0, 1);
  const topSpeed = MAX_SPEED * silhouette.top * (p.nitroOn ? 1.27 : 1);

  if (!racing) {
    p.speed += DECEL * dt;
  } else if (input.up) {
    p.speed += ACCEL * silhouette.accel * (p.nitroOn ? 1.7 : 1) * dt;
  } else if (input.down) {
    p.speed += BRAKE * dt;
  } else {
    p.speed += DECEL * dt;
  }

  p.offroad = Math.abs(p.x) > 1;
  if (p.offroad && p.speed > OFFROAD_LIMIT) {
    p.speed += OFFROAD_DECEL * dt;
    p.shake = Math.max(p.shake, 0.18);
  }
  // Scenery collision: clipping a post or palm costs real speed.
  if (Math.abs(p.x) > 1.12) {
    for (const sprite of seg.sprites) {
      if (overlap(p.x, 0.62, sprite.offset, 0.5) && p.speed > OFFROAD_LIMIT) {
        p.speed = OFFROAD_LIMIT; p.shake = 0.6; events.push('scenery');
      }
    }
  }
  p.x = clamp(p.x, -2.4, 2.4);
  p.speed = clamp(p.speed, 0, topSpeed);
  p.shake = Math.max(0, p.shake - dt * 1.8);

  const prevLap = Math.floor(p.total / track.trackLength);
  p.position = (p.position + p.speed * dt) % track.trackLength;
  if (p.position < 0) p.position += track.trackLength;
  p.total += p.speed * dt;
  if (racing) { p.raceTime += dt; p.lapTime += dt; }
  const nowLap = Math.floor(p.total / track.trackLength);
  if (nowLap > prevLap && p.total > 0) {
    p.lastLap = p.lapTime; p.lapTime = 0;
    if (!p.bestLap || p.lastLap < p.bestLap) p.bestLap = p.lastLap;
    p.lap = nowLap + 1;
    events.push(p.lap > track.circuit.laps ? 'finish' : 'lap');
    if (p.lap > track.circuit.laps) p.finished = true;
  }
  return events;
}

export function speedKmh(speed) { return Math.round(speed / MAX_SPEED * 312); }
export function formatTime(t) {
  if (!t || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
