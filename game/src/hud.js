// hud.js — race HUD, menu, countdown and championship screens.
import { CIRCUITS } from './tracks.js';
import { SILHOUETTES, POINTS } from './cars.js';
import { speedKmh, formatTime } from './physics.js';
import { drawCar } from './render.js';

const W = 1280, H = 720;
const FONT = '"Arial Narrow", Arial, sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(7,12,24,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 900) {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, state) {
  const { track, player, field, rank } = state;
  const circuit = track.circuit;
  // top-left: lap + position, readable at a glance
  panel(ctx, 26, 24, 300, 118);
  text(ctx, `LAP ${Math.min(player.lap, circuit.laps)}/${circuit.laps}`, 48, 62, 52);
  text(ctx, `POS ${rank}/12`, 48, 112, 36, '#ffd21f');
  // top-right: timing tower
  panel(ctx, W - 326, 24, 300, 118);
  text(ctx, formatTime(player.raceTime), W - 48, 58, 40, '#ffffff', 'right');
  text(ctx, `LAST ${formatTime(player.lastLap)}`, W - 48, 96, 24, '#bcd2f5', 'right', 700);
  text(ctx, `BEST ${formatTime(player.bestLap)}`, W - 48, 122, 24, '#8ef0b2', 'right', 700);
  // minimap: the circuit outline with every car on it
  panel(ctx, 26, H - 236, 196, 196, 0.5);
  text(ctx, circuit.name, 124, H - 214, 17, '#bcd2f5', 'center', 700);
  const mx = 46, my = H - 196, mw = 156, mh = 140;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  track.map.forEach((p, i) => {
    const px = mx + p.x * mw, py = my + p.y * mh;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  for (const car of field) {
    const frac = car.isPlayer
      ? ((player.position % track.trackLength) / track.trackLength)
      : ((car.z % track.trackLength) / track.trackLength);
    const p = track.map[Math.floor(frac * (track.map.length - 1))];
    ctx.fillStyle = car.isPlayer ? '#ffd21f' : car.color;
    ctx.beginPath(); ctx.arc(mx + p.x * mw, my + p.y * mh, car.isPlayer ? 6 : 4, 0, Math.PI * 2); ctx.fill();
    if (car.isPlayer) { ctx.strokeStyle = '#14181f'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  // bottom-right: speed + nitro
  panel(ctx, W - 316, H - 176, 290, 136);
  text(ctx, String(speedKmh(player.speed)), W - 118, H - 128, 78, '#ffffff', 'right');
  text(ctx, 'km/h', W - 104, H - 110, 25, '#bcd2f5', 'left', 700);
  text(ctx, player.nitroOn ? 'NITRO!' : 'NITRO  ·  SHIFT', W - 288, H - 84, 17,
    player.nitroOn ? '#7df3ff' : '#bcd2f5', 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(W - 288, H - 70, 234, 18, 9); ctx.fill();
  const nitroGrad = ctx.createLinearGradient(W - 288, 0, W - 54, 0);
  nitroGrad.addColorStop(0, '#1e9bff'); nitroGrad.addColorStop(1, '#7df3ff');
  ctx.fillStyle = nitroGrad;
  if (player.nitro > 0.01) {
    ctx.beginPath(); ctx.roundRect(W - 288, H - 70, 234 * player.nitro, 18, 9); ctx.fill();
  }
  // centre callouts
  if (player.slipstream > 0.15) {
    text(ctx, 'SLIPSTREAM +NITRO', W / 2, 118, 34, '#7df3ff', 'center');
  } else if (player.drifting) {
    text(ctx, 'DRIFT +NITRO', W / 2, 118, 34, '#ffd21f', 'center');
  }
  if (state.message) {
    text(ctx, state.message, W / 2, 196, 64, '#ffffff', 'center');
  }
}

export function drawCountdown(ctx, lights, go) {
  panel(ctx, W / 2 - 230, 92, 460, 108, 0.72);
  for (let i = 0; i < 5; i++) {
    const cx = W / 2 - 160 + i * 80;
    ctx.fillStyle = go ? '#2ee66b' : (i < lights ? '#ff3b30' : 'rgba(255,255,255,0.18)');
    ctx.beginPath(); ctx.arc(cx, 146, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  }
  if (go) text(ctx, 'GO!', W / 2, 262, 84, '#2ee66b', 'center');
}

export const MENU_LAYOUT = {
  circuitCards: CIRCUITS.map((c, i) => ({ x: 70 + i * 295, y: 318, w: 270, h: 196 })),
  carCards: SILHOUETTES.map((s, i) => ({ x: 70 + i * 295, y: 548, w: 270, h: 118 })),
  start: { x: W / 2 - 210, y: 232, w: 420, h: 62 },
};

export function drawMenu(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a1730'); grad.addColorStop(0.55, '#17305e'); grad.addColorStop(1, '#3d1e63');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // checker banner
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = i % 2 ? '#f4f4f0' : '#14181f';
    ctx.fillRect(i * 40, 0, 40, 22);
    ctx.fillStyle = i % 2 ? '#14181f' : '#f4f4f0';
    ctx.fillRect(i * 40, 22, 40, 22);
  }
  text(ctx, 'SLIPSTREAM-12', W / 2, 108, 96, '#ffffff', 'center');
  text(ctx, '4 CIRCUITS · 12 RACERS · 5 LAPS · ONE CHAMPION', W / 2, 168, 30, '#ffd21f', 'center');
  text(ctx, 'Brake early. Drift the hairpin. Ride the slipstream. Spend the nitro.', W / 2, 204, 24, '#bcd2f5', 'center', 700);
  const s = MENU_LAYOUT.start;
  ctx.fillStyle = '#ffd21f';
  ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, 16); ctx.fill();
  text(ctx, state.championship ? `▶  RACE ROUND ${state.round + 1} OF 4` : '▶  START CHAMPIONSHIP', W / 2, s.y + 32, 32, '#14181f', 'center');
  CIRCUITS.forEach((c, i) => {
    const card = MENU_LAYOUT.circuitCards[i];
    const selected = state.circuitIdx === i;
    panel(ctx, card.x, card.y, card.w, card.h, selected ? 0.88 : 0.55);
    if (selected) { ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 14); ctx.stroke(); }
    const sky = ctx.createLinearGradient(0, card.y + 14, 0, card.y + 92);
    sky.addColorStop(0, c.sky[0]); sky.addColorStop(1, c.sky[2]);
    ctx.fillStyle = sky;
    ctx.beginPath(); ctx.roundRect(card.x + 14, card.y + 14, card.w - 28, 78, 10); ctx.fill();
    ctx.fillStyle = c.sun;
    ctx.beginPath(); ctx.arc(card.x + card.w - 52, card.y + 42, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.near;
    ctx.beginPath(); ctx.moveTo(card.x + 14, card.y + 92);
    ctx.lineTo(card.x + 80, card.y + 52); ctx.lineTo(card.x + 140, card.y + 92);
    ctx.lineTo(card.x + 196, card.y + 58); ctx.lineTo(card.x + card.w - 14, card.y + 92);
    ctx.closePath(); ctx.fill();
    text(ctx, c.name, card.x + card.w / 2, card.y + 118, 23, '#ffffff', 'center');
    text(ctx, c.place, card.x + card.w / 2, card.y + 146, 15, '#ffd21f', 'center', 700);
    text(ctx, `${c.laps} laps · ${c.weather === 'rain' ? 'rain' : 'dry'} · grip ${Math.round(c.grip * 100)}%`,
      card.x + card.w / 2, card.y + 172, 18, '#bcd2f5', 'center', 700);
  });
  SILHOUETTES.forEach((sil, i) => {
    const card = MENU_LAYOUT.carCards[i];
    const selected = state.carIdx === i;
    panel(ctx, card.x, card.y, card.w, card.h, selected ? 0.88 : 0.55);
    if (selected) { ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 14); ctx.stroke(); }
    drawCar(ctx, card.x + 74, card.y + 96, 118,
      { color: '#ffd21f', trim: '#141414', number: 12, silhouette: sil }, {});
    text(ctx, sil.name, card.x + 146, card.y + 38, 22, '#ffffff', 'left');
    text(ctx, sil.note, card.x + 146, card.y + 68, 14, '#bcd2f5', 'left', 700);
    text(ctx, `TOP ${Math.round(sil.top * 312)} km/h`, card.x + 146, card.y + 94, 17, '#8ef0b2', 'left', 700);
  });
  text(ctx, 'Click a circuit and a car, then START · ↑↓←→ drive · SPACE drift · SHIFT nitro',
    W / 2, H - 18, 19, '#93a9cf', 'center', 700);
}

export function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,20,0.78)'; ctx.fillRect(0, 0, W, H);
  const { results, circuit, round, championship, totals } = state;
  text(ctx, championship && round >= 3 ? '🏆 CHAMPIONSHIP FINAL' : `${circuit.name} — RESULTS`,
    W / 2, 74, 54, '#ffffff', 'center');
  text(ctx, championship ? `Round ${round + 1} of 4 · points 25-18-15-12-10-8-6-4-2-1` : 'Exhibition race',
    W / 2, 118, 24, '#ffd21f', 'center', 700);
  panel(ctx, W / 2 - 430, 146, 860, 452, 0.85);
  results.forEach((car, i) => {
    const y = 178 + i * 36;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,31,0.18)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 410, y - 16, 820, 32, 8); ctx.fill();
    }
    text(ctx, `${i + 1}.`, W / 2 - 380, y, 26, i === 0 ? '#ffd21f' : '#bcd2f5', 'right');
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.roundRect(W / 2 - 356, y - 11, 34, 22, 5); ctx.fill();
    text(ctx, car.name, W / 2 - 306, y, 26, car.isPlayer ? '#ffd21f' : '#ffffff');
    text(ctx, car.silhouette.name, W / 2 - 60, y, 21, '#93a9cf', 'left', 700);
    text(ctx, `+${POINTS[i]} pts`, W / 2 + 190, y, 24, '#8ef0b2', 'right', 700);
    text(ctx, `${totals[car.name] || 0} total`, W / 2 + 390, y, 24, '#ffffff', 'right', 700);
  });
  text(ctx, championship && round < 3 ? 'ENTER — next round' : 'ENTER — back to menu',
    W / 2, H - 52, 30, '#ffd21f', 'center');
}
