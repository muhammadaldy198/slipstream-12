// render.js — pseudo-3D road renderer: sky, parallax, road, scenery, cars.
import { SEG_LEN, ROAD_W, segmentAt } from './tracks.js';

export const CAMERA_H = 1180;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_H * CAMERA_DEPTH;
const DRAW_DISTANCE = 150;
const FOG_DENSITY = 5.2;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function project(p, camX, camY, camZ, w, h) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(w / 2 + p.screen.scale * p.camera.x * w / 2);
  p.screen.y = Math.round(h / 2 - p.screen.scale * p.camera.y * h / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * w / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// ---- detailed rear-view car, four silhouettes told apart at a glance ----
export function drawCar(ctx, cx, baseY, w, car, opts = {}) {
  const sil = car.silhouette.id;
  const h = w * (sil === 'mule' ? 0.52 : sil === 'viper' ? 0.34 : 0.42);
  const bodyW = w * (sil === 'viper' ? 1.0 : sil === 'dart' ? 0.86 : 0.94);
  const x = cx - bodyW / 2, y = baseY - h;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate((opts.lean || 0) * 0.06);
  ctx.translate(-cx, -baseY);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(cx, baseY + h * 0.03, bodyW * 0.56, h * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  // tires
  ctx.fillStyle = '#101216';
  const tw = bodyW * 0.16, th = h * 0.52;
  for (const s of [-1, 1]) {
    const tx = cx + s * bodyW * 0.42 - tw / 2;
    ctx.beginPath(); ctx.roundRect(tx, baseY - th, tw, th, tw * 0.32); ctx.fill();
    ctx.fillStyle = '#2c313a';
    ctx.beginPath(); ctx.roundRect(tx + tw * 0.22, baseY - th * 0.82, tw * 0.56, th * 0.6, 3); ctx.fill();
    ctx.fillStyle = '#101216';
  }
  // body
  const grad = ctx.createLinearGradient(x, y, x, baseY);
  grad.addColorStop(0, shade(car.color.startsWith('#') ? car.color : '#888888', 1.18));
  grad.addColorStop(0.55, car.color);
  grad.addColorStop(1, shade(car.color.startsWith('#') ? car.color : '#888888', 0.62));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x + bodyW * 0.04, baseY - h * 0.08);
  ctx.lineTo(x + bodyW * 0.02, y + h * 0.42);
  ctx.quadraticCurveTo(x + bodyW * 0.06, y + h * 0.2, x + bodyW * 0.22, y + h * 0.16);
  ctx.lineTo(x + bodyW * 0.78, y + h * 0.16);
  ctx.quadraticCurveTo(x + bodyW * 0.94, y + h * 0.2, x + bodyW * 0.98, y + h * 0.42);
  ctx.lineTo(x + bodyW * 0.96, baseY - h * 0.08);
  ctx.quadraticCurveTo(cx, baseY + h * 0.02, x + bodyW * 0.04, baseY - h * 0.08);
  ctx.fill();
  // cabin / glass
  const cabW = bodyW * (sil === 'mule' ? 0.72 : 0.58);
  const cabH = h * (sil === 'mule' ? 0.52 : 0.42);
  ctx.fillStyle = '#101826';
  ctx.beginPath();
  ctx.moveTo(cx - cabW / 2, y + h * 0.2);
  ctx.lineTo(cx - cabW * 0.38, y + h * 0.2 - cabH);
  ctx.quadraticCurveTo(cx, y + h * 0.14 - cabH, cx + cabW * 0.38, y + h * 0.2 - cabH);
  ctx.lineTo(cx + cabW / 2, y + h * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(150,205,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(cx - cabW * 0.3, y + h * 0.16 - cabH * 0.72);
  ctx.lineTo(cx - cabW * 0.05, y + h * 0.16 - cabH * 0.72);
  ctx.lineTo(cx - cabW * 0.18, y + h * 0.18);
  ctx.lineTo(cx - cabW * 0.38, y + h * 0.18);
  ctx.closePath(); ctx.fill();
  // racing stripe + number roundel
  ctx.fillStyle = car.trim;
  ctx.fillRect(cx - bodyW * 0.055, y + h * 0.18, bodyW * 0.11, h * 0.62);
  if (w > 46) {
    ctx.beginPath(); ctx.arc(cx, y + h * 0.52, h * 0.21, 0, Math.PI * 2);
    ctx.fillStyle = '#f7f7f2'; ctx.fill();
    ctx.fillStyle = '#14181f';
    ctx.font = `900 ${Math.round(h * 0.3)}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), cx, y + h * 0.54);
  }
  // spoiler / fin / roof rack by silhouette
  ctx.fillStyle = '#161a21';
  if (sil === 'viper' || sil === 'falcon') {
    const sw = bodyW * (sil === 'viper' ? 1.04 : 0.9);
    ctx.fillRect(cx - sw / 2, y - h * 0.16, sw, h * 0.09);
    ctx.fillRect(cx - bodyW * 0.3, y - h * 0.08, bodyW * 0.05, h * 0.24);
    ctx.fillRect(cx + bodyW * 0.25, y - h * 0.08, bodyW * 0.05, h * 0.24);
  } else if (sil === 'dart') {
    ctx.beginPath();
    ctx.moveTo(cx, y - h * 0.34); ctx.lineTo(cx + bodyW * 0.05, y + h * 0.2);
    ctx.lineTo(cx - bodyW * 0.05, y + h * 0.2); ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = '#161a21'; ctx.lineWidth = Math.max(2, h * 0.05);
    ctx.strokeRect(cx - cabW * 0.42, y + h * 0.12 - cabH, cabW * 0.84, h * 0.1);
  }
  // tail lights
  const glow = opts.brake ? 1 : 0.55;
  ctx.fillStyle = `rgba(255,${Math.round(60 * glow)},50,${0.55 + glow * 0.45})`;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(cx + s * bodyW * 0.36 - bodyW * 0.11, y + h * 0.34, bodyW * 0.22, h * 0.11, h * 0.05);
    ctx.fill();
  }
  // diffuser + exhausts, nitro flame
  ctx.fillStyle = '#14171d';
  ctx.fillRect(x + bodyW * 0.14, baseY - h * 0.17, bodyW * 0.72, h * 0.13);
  for (const s of [-1, 1]) {
    const ex = cx + s * bodyW * 0.24;
    if (opts.nitro) {
      const fl = h * (0.55 + Math.random() * 0.35);
      const fg = ctx.createLinearGradient(ex, baseY, ex, baseY + fl);
      fg.addColorStop(0, '#bdf3ff'); fg.addColorStop(0.4, '#2ea8ff'); fg.addColorStop(1, 'rgba(46,168,255,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(ex - bodyW * 0.045, baseY - h * 0.05);
      ctx.lineTo(ex + bodyW * 0.045, baseY - h * 0.05);
      ctx.lineTo(ex, baseY + fl); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#9aa4b2';
    ctx.beginPath(); ctx.arc(ex, baseY - h * 0.1, Math.max(1.5, h * 0.045), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawScenery(ctx, kind, x, baseY, size, theme, t) {
  ctx.save();
  if (kind === 'palm') {
    ctx.strokeStyle = '#5d4028'; ctx.lineWidth = Math.max(2, size * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + size * 0.12, baseY - size * 0.6, x + size * 0.3, baseY - size); ctx.stroke();
    ctx.strokeStyle = '#1e7a46'; ctx.lineWidth = Math.max(2, size * 0.055);
    for (let i = 0; i < 7; i++) {
      const a = -0.25 - i * 0.42;
      ctx.beginPath(); ctx.moveTo(x + size * 0.3, baseY - size);
      ctx.quadraticCurveTo(
        x + size * 0.3 + Math.cos(a) * size * 0.5, baseY - size + Math.sin(a) * size * 0.34,
        x + size * 0.3 + Math.cos(a) * size * 0.78, baseY - size + Math.sin(a) * size * 0.34 + size * 0.3);
      ctx.stroke();
    }
  } else if (kind === 'pine') {
    ctx.fillStyle = '#4a3421'; ctx.fillRect(x - size * 0.045, baseY - size * 0.22, size * 0.09, size * 0.22);
    for (let i = 0; i < 3; i++) {
      const wdt = size * (0.62 - i * 0.15), top = baseY - size * (0.95 - i * 0.26);
      ctx.fillStyle = i % 2 ? '#1d4d33' : '#256b45';
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - wdt / 2, top + size * 0.42);
      ctx.lineTo(x + wdt / 2, top + size * 0.42); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'cactus') {
    ctx.strokeStyle = '#2e7d4f'; ctx.lineWidth = Math.max(3, size * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, baseY - size); ctx.stroke();
    ctx.lineWidth = Math.max(2, size * 0.11);
    ctx.beginPath(); ctx.moveTo(x, baseY - size * 0.55); ctx.lineTo(x - size * 0.3, baseY - size * 0.55);
    ctx.lineTo(x - size * 0.3, baseY - size * 0.82); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, baseY - size * 0.42); ctx.lineTo(x + size * 0.3, baseY - size * 0.42);
    ctx.lineTo(x + size * 0.3, baseY - size * 0.7); ctx.stroke();
  } else if (kind === 'lamp') {
    ctx.strokeStyle = '#39445c'; ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, baseY - size);
    ctx.lineTo(x + (x < 640 ? size * 0.34 : -size * 0.34), baseY - size); ctx.stroke();
    const lx = x + (x < 640 ? size * 0.34 : -size * 0.34);
    const glow = ctx.createRadialGradient(lx, baseY - size, 1, lx, baseY - size, size * 0.34);
    glow.addColorStop(0, 'rgba(140,240,255,0.55)'); glow.addColorStop(1, 'rgba(140,240,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, baseY - size, size * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dff8ff';
    ctx.beginPath(); ctx.arc(lx, baseY - size, Math.max(2, size * 0.06), 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'board') {
    const bw = size * 1.5, bh = size * 0.62;
    ctx.fillStyle = '#232a38'; ctx.fillRect(x - size * 0.05, baseY - bh, size * 0.1, bh);
    ctx.fillStyle = '#0d1526'; ctx.fillRect(x - bw / 2, baseY - bh - size * 0.62, bw, size * 0.62);
    ctx.strokeStyle = theme.rumble[1]; ctx.lineWidth = Math.max(2, size * 0.04);
    ctx.strokeRect(x - bw / 2, baseY - bh - size * 0.62, bw, size * 0.62);
    if (size > 26) {
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(size * 0.165)}px Arial`;
      ctx.fillText('SLIPSTREAM-12', x, baseY - bh - size * 0.31);
    }
  } else { // post
    ctx.fillStyle = '#e8ecf2'; ctx.fillRect(x - size * 0.06, baseY - size * 0.5, size * 0.12, size * 0.5);
    ctx.fillStyle = theme.rumble[1]; ctx.fillRect(x - size * 0.06, baseY - size * 0.5, size * 0.12, size * 0.16);
  }
  ctx.restore();
}

function drawGantry(ctx, seg, theme) {
  const p = seg.p1.screen;
  if (!p.scale || p.y > 720) return;
  const half = p.w * 1.28;
  const top = p.y - p.w * 0.62;
  if (half < 30) return;
  ctx.fillStyle = '#1b2230';
  ctx.fillRect(p.x - half - p.w * 0.045, top, p.w * 0.07, p.y - top);
  ctx.fillRect(p.x + half - p.w * 0.025, top, p.w * 0.07, p.y - top);
  const bh = Math.max(14, p.w * 0.17);
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(p.x - half - p.w * 0.05, top - bh, half * 2 + p.w * 0.1, bh);
  // checker strip
  const cells = 16, cw = (half * 2 + p.w * 0.1) / cells;
  for (let i = 0; i < cells; i++) {
    ctx.fillStyle = i % 2 ? '#f4f4f0' : '#14181f';
    ctx.fillRect(p.x - half - p.w * 0.05 + i * cw, top - bh, cw + 1, bh * 0.34);
  }
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(bh * 0.52)}px Arial`;
  ctx.fillText(`${theme.name}  ·  START / FINISH`, p.x, top - bh * 0.3);
}

function drawSky(ctx, w, h, theme, skyOff, hillOff, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  grad.addColorStop(0, theme.sky[0]); grad.addColorStop(0.62, theme.sky[1]); grad.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  // sun / moon with halo
  const sx = w * 0.72 - (skyOff % w) * 0.12, sy = h * theme.sunY;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.34);
  halo.addColorStop(0, 'rgba(255,240,200,0.75)'); halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h * 0.7);
  ctx.fillStyle = theme.sun;
  ctx.beginPath(); ctx.arc(sx, sy, h * 0.055, 0, Math.PI * 2); ctx.fill();
  // far ridge / skyline
  for (const [color, amp, base, off] of [[theme.far, 0.1, 0.56, skyOff], [theme.near, 0.07, 0.6, hillOff]]) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, h * base);
    for (let x = 0; x <= w; x += 16) {
      const u = (x + off) / w;
      const y = h * base - Math.abs(Math.sin(u * 9.4) * 0.6 + Math.sin(u * 23.7) * 0.4) * h * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h * 0.64); ctx.lineTo(0, h * 0.64); ctx.closePath(); ctx.fill();
  }
  if (theme.scenery === 'lamp') { // lit windows on the harbour skyline
    ctx.fillStyle = 'rgba(255,214,120,0.9)';
    for (let i = 0; i < 90; i++) {
      const x = ((i * 137.5 - hillOff * 0.7) % w + w) % w;
      const y = h * (0.4 + ((i * 53) % 17) / 100);
      ctx.fillRect(x, y, 3, 4);
    }
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  let skyOff = 0, hillOff = 0;

  function draw(state) {
    const { track, player, field, t } = state;
    const theme = track.circuit;
    const baseSeg = segmentAt(track, player.position);
    const basePct = (player.position % SEG_LEN) / SEG_LEN;
    const playerSeg = segmentAt(track, player.position + PLAYER_Z);
    const playerPct = ((player.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
    const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
    const speedRatio = player.speed / (SEG_LEN * 60);

    skyOff += playerSeg.curve * speedRatio * 1.4;
    hillOff += playerSeg.curve * speedRatio * 3.2;
    drawSky(ctx, W, H, theme, skyOff, hillOff, t);

    // assign rival cars to segments for this frame
    for (const seg of track.segments) seg.cars.length = 0;
    for (const car of field) {
      if (car.isPlayer) continue;
      segmentAt(track, car.z).cars.push(car);
    }

    let maxY = H;
    let x = 0, dx = -(baseSeg.curve * basePct);
    const shakeX = player.shake ? (Math.random() - 0.5) * player.shake * 14 : 0;
    const shakeY = player.shake ? (Math.random() - 0.5) * player.shake * 8 : 0;

    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const seg = track.segments[(baseSeg.index + n) % track.segments.length];
      seg.looped = seg.index < baseSeg.index ? track.trackLength : 0;
      seg.fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DISTANCE, 2.1));
      seg.clip = maxY;
      const camZ = player.position - (seg.looped ? track.trackLength : 0);
      project(seg.p1, player.x * ROAD_W - x, playerY + CAMERA_H, camZ, W, H);
      project(seg.p2, player.x * ROAD_W - x - dx, playerY + CAMERA_H, camZ, W, H);
      x += dx; dx += seg.curve;
      seg.p1.screen.x += shakeX; seg.p2.screen.x += shakeX;
      seg.p1.screen.y += shakeY; seg.p2.screen.y += shakeY;
      if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;

      const c = seg.color;
      ctx.fillStyle = theme.ground[c];
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
      const r1 = seg.p1.screen.w / 7, r2 = seg.p2.screen.w / 7;
      polygon(ctx, seg.p1.screen.x - seg.p1.screen.w - r1, seg.p1.screen.y,
        seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y,
        seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y,
        seg.p2.screen.x - seg.p2.screen.w - r2, seg.p2.screen.y, theme.rumble[c]);
      polygon(ctx, seg.p1.screen.x + seg.p1.screen.w + r1, seg.p1.screen.y,
        seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y,
        seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y,
        seg.p2.screen.x + seg.p2.screen.w + r2, seg.p2.screen.y, theme.rumble[c]);
      polygon(ctx, seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y,
        seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y,
        seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y,
        seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y, theme.road[c]);
      if (seg.index < 2) { // start/finish checker band across the road
        const cells = 10;
        for (let i = 0; i < cells; i++) {
          const fx1 = seg.p1.screen.x - seg.p1.screen.w + (2 * seg.p1.screen.w * i) / cells;
          const fx2 = seg.p1.screen.x - seg.p1.screen.w + (2 * seg.p1.screen.w * (i + 1)) / cells;
          const gx1 = seg.p2.screen.x - seg.p2.screen.w + (2 * seg.p2.screen.w * i) / cells;
          const gx2 = seg.p2.screen.x - seg.p2.screen.w + (2 * seg.p2.screen.w * (i + 1)) / cells;
          polygon(ctx, fx1, seg.p1.screen.y, fx2, seg.p1.screen.y, gx2, seg.p2.screen.y, gx1, seg.p2.screen.y,
            (i + seg.index) % 2 ? '#f4f4f0' : '#14181f');
        }
      } else if (c === 0) { // lane dashes
        for (const laneX of [-0.34, 0.34]) {
          const lw1 = seg.p1.screen.w * 0.022, lw2 = seg.p2.screen.w * 0.022;
          polygon(ctx,
            seg.p1.screen.x + seg.p1.screen.w * laneX - lw1, seg.p1.screen.y,
            seg.p1.screen.x + seg.p1.screen.w * laneX + lw1, seg.p1.screen.y,
            seg.p2.screen.x + seg.p2.screen.w * laneX + lw2, seg.p2.screen.y,
            seg.p2.screen.x + seg.p2.screen.w * laneX - lw2, seg.p2.screen.y, theme.lane);
        }
      }
      if (seg.fog > 0.02) {
        ctx.fillStyle = `${theme.fog}${(seg.fog * 0.92).toFixed(3)})`;
        ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
      }
      maxY = seg.p1.screen.y;
    }

    // sprites + rival cars, far to near
    for (let n = DRAW_DISTANCE - 1; n > 0; n--) {
      const seg = track.segments[(baseSeg.index + n) % track.segments.length];
      if (seg.index === 0) drawGantry(ctx, seg, theme);
      for (const sprite of seg.sprites) {
        const scale = seg.p1.screen.scale;
        if (!scale) continue;
        const sx = seg.p1.screen.x + scale * sprite.offset * ROAD_W * W / 2;
        const size = scale * ROAD_W * W / 2 * 0.46 * sprite.scale;
        if (size < 3 || seg.p1.screen.y > seg.clip + size) continue;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
        drawScenery(ctx, sprite.kind, sx, seg.p1.screen.y, size, theme, t);
        ctx.restore();
      }
      for (const car of seg.cars) {
        // Never draw a rival who is behind the player's car.
        const playerCarZ = (player.position + PLAYER_Z) % track.trackLength;
        const dzAhead = ((car.z - playerCarZ) % track.trackLength + track.trackLength) % track.trackLength;
        if (dzAhead > track.trackLength - 2600) continue;
        const pct = (car.z % SEG_LEN) / SEG_LEN;
        const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * pct;
        if (!scale) continue;
        const cx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct
          + scale * car.offset * ROAD_W * W / 2;
        const cy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
        const cw = scale * ROAD_W * W / 2 * 0.34;
        if (cw < 4) continue;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, W, seg.clip + cw * 0.1); ctx.clip();
        drawCar(ctx, cx, cy, cw, car, { brake: Math.abs(seg.curve) > 3.4 });
        ctx.restore();
      }
    }

    // drift smoke behind the player car
    if (state.smoke) {
      for (const puff of state.smoke) {
        ctx.fillStyle = `rgba(235,238,245,${(puff.life * 0.34).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    // player car: big, low, leaning with steering and drift
    const bounce = Math.sin(t * 31) * speedRatio * 2.2 + (player.offroad ? Math.sin(t * 47) * 3.4 : 0);
    const carW = W * 0.30;
    const carX = W / 2 - player.steer * W * 0.012 + shakeX;
    const carY = H - 26 + bounce;
    ctx.save();
    ctx.translate(carX, carY);
    ctx.rotate(player.driftAngle * 0.19 + player.steer * 0.018);
    ctx.translate(-carX, -carY);
    drawCar(ctx, carX, carY, carW, state.playerCar, {
      lean: player.steer, brake: state.braking, nitro: player.nitroOn,
    });
    ctx.restore();

    // speed lines + rain + vignette: speed you can see in the frame
    if (speedRatio > 0.72) {
      ctx.strokeStyle = `rgba(255,255,255,${((speedRatio - 0.72) * 0.9).toFixed(3)})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.sin(t * 7 + i) * 0.2;
        const r1 = W * (0.34 + ((i * 37) % 10) / 90), r2 = r1 + 46 + speedRatio * 60;
        ctx.beginPath();
        ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.56);
        ctx.lineTo(W / 2 + Math.cos(a) * r2, H / 2 + Math.sin(a) * r2 * 0.56);
        ctx.stroke();
      }
    }
    if (theme.weather === 'rain') {
      ctx.strokeStyle = 'rgba(200,222,245,0.5)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 130; i++) {
        const rx = ((i * 173 + t * 620) % (W + 80)) - 40;
        const ry = ((i * 311 + t * 1500) % H);
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 24);
      }
      ctx.stroke();
    }
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  }

  return { ctx, draw, width: W, height: H };
}
