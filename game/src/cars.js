// cars.js — the 12-car field: four silhouettes, named drivers, rival AI pace.
export const SILHOUETTES = [
  { id: 'falcon', name: 'FALCON GT', top: 1.0, accel: 1.0, grip: 1.0, note: 'Balanced everywhere' },
  { id: 'viper', name: 'VIPER RS', top: 1.045, accel: 0.94, grip: 0.93, note: 'Fastest on the straight' },
  { id: 'mule', name: 'MULE 4x4', top: 0.965, accel: 1.08, grip: 1.12, note: 'Rain-proof traction' },
  { id: 'dart', name: 'DART S', top: 0.99, accel: 1.12, grip: 0.97, note: 'Launches off corners' },
];

export const DRIVERS = [
  { name: 'YOU', color: '#ffd21f', trim: '#141414', number: 12, skill: 1 },
  { name: 'M. VOSS', color: '#e63b2e', trim: '#ffffff', number: 3, skill: 0.985 },
  { name: 'K. AMARI', color: '#2470e0', trim: '#ffd21f', number: 7, skill: 0.978 },
  { name: 'R. IBARRA', color: '#18a058', trim: '#ffffff', number: 21, skill: 0.972 },
  { name: 'S. LINDQVIST', color: '#f2f2f2', trim: '#2470e0', number: 5, skill: 0.966 },
  { name: 'T. OKAFOR', color: '#ff7a1a', trim: '#141414', number: 44, skill: 0.961 },
  { name: 'J. MARCEAU', color: '#8b3fe8', trim: '#ffffff', number: 9, skill: 0.956 },
  { name: 'P. NOWAK', color: '#12b5c9', trim: '#0b2a3a', number: 18, skill: 0.951 },
  { name: 'A. REYES', color: '#e83e8c', trim: '#ffffff', number: 27, skill: 0.946 },
  { name: 'D. KOVAC', color: '#5b6672', trim: '#ffd21f', number: 31, skill: 0.941 },
  { name: 'H. TANAKA', color: '#b8d62e', trim: '#1d2b10', number: 63, skill: 0.936 },
  { name: 'L. FERRAND', color: '#7a4a21', trim: '#ffe9c9', number: 88, skill: 0.931 },
];

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0];

// Grid order: the player starts 8th and must fight through the pack.
export function buildField(playerSilhouette) {
  return DRIVERS.map((d, i) => ({
    ...d,
    silhouette: i === 0 ? playerSilhouette : SILHOUETTES[i % SILHOUETTES.length],
    isPlayer: i === 0,
    z: 0, offset: 0, speed: 0, total: 0, lap: 1,
    wobble: i * 1.37, finished: false, finishTime: 0,
  }));
}

export function placeGrid(field, trackLength) {
  const order = [1, 2, 3, 4, 5, 6, 7, 0, 8, 9, 10, 11];
  order.forEach((driverIdx, slot) => {
    const car = field[driverIdx];
    car.z = (trackLength - 1400 - slot * 620 + trackLength) % trackLength;
    car.offset = slot % 2 === 0 ? -0.42 : 0.42;
    car.total = -1400 - slot * 620;
    car.speed = 0; car.lap = 1; car.finished = false; car.finishTime = 0;
  });
}

// Rivals: pace by skill, slow for curvature, mild rubber-banding keeps the
// field close for a whole race without ever teleporting anyone.
export function updateRival(car, dt, ctx) {
  const { track, playerTotal, raceTime } = ctx;
  const seg = track.segments[Math.floor(car.z / 200) % track.segments.length];
  const ahead = track.segments[(seg.index + 14) % track.segments.length];
  const curveLoad = Math.max(Math.abs(seg.curve), Math.abs(ahead.curve) * 0.85);
  let target = ctx.maxSpeed * car.skill * car.silhouette.top;
  target *= 1 - Math.min(0.34, curveLoad * 0.045);
  const gap = car.total - playerTotal;
  if (gap > 9000) target *= 0.965;
  else if (gap < -9000) target *= 1.03;
  const rate = car.speed < target ? ctx.accel * car.silhouette.accel : ctx.brake * 0.7;
  car.speed += Math.sign(target - car.speed) * Math.min(Math.abs(target - car.speed), rate * dt);
  car.z += car.speed * dt;
  car.total += car.speed * dt;
  if (car.z >= track.trackLength) { car.z -= track.trackLength; car.lap += 1; }
  const line = -Math.sign(seg.curve) * Math.min(0.55, Math.abs(seg.curve) * 0.09);
  car.offset += ((line + Math.sin(raceTime * 0.7 + car.wobble) * 0.14) - car.offset) * Math.min(1, dt * 1.6);
  car.offset = Math.max(-0.82, Math.min(0.82, car.offset));
}

export function rankField(field) {
  return [...field].sort((a, b) => b.total - a.total);
}
