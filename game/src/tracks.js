// tracks.js — the four SLIPSTREAM-12 circuits: layout, theme, scenery, minimap.
export const SEG_LEN = 200;
export const RUMBLE = 3;
export const ROAD_W = 2150;

const LENGTH = { short: 26, med: 46, long: 72 };
const CURVE = { none: 0, easy: 2, med: 4, hard: 6 };
const HILL = { none: 0, low: 22, med: 44, high: 70 };

export const CIRCUITS = [
  {
    id: 'solmar', name: 'SOLMAR COAST', place: 'Round 1 · Sunset causeway', laps: 5,
    tag: 'Fast sweepers over the sea. Brake late, drift the hairpin.',
    sky: ['#2b4a8f', '#e2703a', '#ffd98a'], sun: '#fff3c4', sunY: 0.34,
    far: '#5b3a6e', near: '#2e2a55', ground: ['#c4703f', '#bd6839'],
    road: ['#3c414d', '#363b46'], rumble: ['#f4f1e8', '#d63b2f'], lane: '#f7e9b8',
    fog: 'rgba(242,150,90,', scenery: 'palm', weather: 'clear', grip: 1,
    plan: [
      ['long', 'none', 'none'], ['med', 'easy', 'low'], ['med', 'med', 'none'],
      ['short', 'hard', 'low'], ['long', 'easy', 'med'], ['med', 'none', 'high'],
      ['med', 'med', 'low'], ['short', 'hard', 'none'], ['long', 'easy', 'none'],
      ['med', 'med', 'med'], ['short', 'easy', 'none'], ['med', 'none', 'low'],
    ],
  },
  {
    id: 'velharbor', name: 'VELHARBOR NIGHT', place: 'Round 2 · Neon harbour streets', laps: 5,
    tag: 'Tight neon corners. The walls are close and the pack is closer.',
    sky: ['#050914', '#12224d', '#3d1e63'], sun: '#e8f2ff', sunY: 0.16,
    far: '#0d1830', near: '#131f3d', ground: ['#101a30', '#0c1426'],
    road: ['#2c303c', '#262a35'], rumble: ['#19d3da', '#ff2e88'], lane: '#b8f4ff',
    fog: 'rgba(20,30,70,', scenery: 'lamp', weather: 'clear', grip: 0.97,
    plan: [
      ['med', 'none', 'none'], ['short', 'hard', 'none'], ['med', 'easy', 'none'],
      ['short', 'med', 'none'], ['short', 'hard', 'none'], ['long', 'easy', 'none'],
      ['short', 'med', 'none'], ['short', 'hard', 'none'], ['med', 'easy', 'none'],
      ['short', 'med', 'none'], ['long', 'none', 'none'], ['short', 'hard', 'none'],
    ],
  },
  {
    id: 'kestrel', name: 'KESTREL PASS', place: 'Round 3 · Alpine rain', laps: 5,
    tag: 'Rain-slick climbs. Early braking wins; greed spins.',
    sky: ['#33415c', '#5d718c', '#9db3c4'], sun: '#dfe9f2', sunY: 0.2,
    far: '#42536b', near: '#2c3a4d', ground: ['#33523f', '#2a4635'],
    road: ['#333943', '#2e333c'], rumble: ['#eef2f4', '#c23b31'], lane: '#ffe9a8',
    fog: 'rgba(150,170,190,', scenery: 'pine', weather: 'rain', grip: 0.82,
    plan: [
      ['med', 'easy', 'high'], ['med', 'med', 'med'], ['short', 'hard', 'low'],
      ['long', 'easy', 'none'], ['med', 'med', 'high'], ['short', 'hard', 'med'],
      ['med', 'easy', 'low'], ['long', 'none', 'med'], ['short', 'hard', 'none'],
      ['med', 'med', 'high'], ['med', 'easy', 'low'], ['short', 'med', 'none'],
    ],
  },
  {
    id: 'dunmore', name: 'DUNMORE DUNES', place: 'Round 4 · Desert dawn final', laps: 5,
    tag: 'Blind crests at dawn. Commit, or watch the title drive away.',
    sky: ['#3a2b63', '#c75146', '#ffc46b'], sun: '#fff0b8', sunY: 0.3,
    far: '#7a3b4d', near: '#59304a', ground: ['#d69a55', '#cf904e'],
    road: ['#44404a', '#3d3943'], rumble: ['#fdf6e3', '#b83a2e'], lane: '#fff3c4',
    fog: 'rgba(230,160,100,', scenery: 'cactus', weather: 'clear', grip: 0.94,
    plan: [
      ['long', 'easy', 'med'], ['med', 'none', 'high'], ['short', 'hard', 'low'],
      ['long', 'med', 'none'], ['med', 'easy', 'high'], ['short', 'hard', 'med'],
      ['long', 'none', 'none'], ['med', 'med', 'low'], ['short', 'easy', 'high'],
      ['med', 'hard', 'none'], ['long', 'easy', 'med'], ['med', 'none', 'low'],
    ],
  },
];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n, curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [], cars: [], fog: 0, looped: 0, clip: 0,
    color: Math.floor(n / RUMBLE) % 2,
  });
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + Math.round(y) * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter),
      startY + (endY - startY) * (n / total) * (n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve,
      startY + (endY - startY) * ((enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    const t = (enter + hold + n) / total;
    addSegment(segments, curve * (1 - n / leave),
      startY + (endY - startY) * (1 - (1 - t) * (1 - t)));
  }
}

function addSprite(segments, index, kind, offset, scale) {
  const seg = segments[((index % segments.length) + segments.length) % segments.length];
  seg.sprites.push({ kind, offset, scale });
}

// Deterministic scenery so every render of a circuit looks the same.
function seedRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildCircuit(circuit, seed) {
  const segments = [];
  let sign = 1;
  for (const [len, curve, hill] of circuit.plan) {
    const n = LENGTH[len];
    addRoad(segments, n, n, n, CURVE[curve] * sign, HILL[hill] * (sign > 0 ? 1 : -0.6));
    if (curve !== 'none') sign = -sign;
  }
  // Close the loop: ease the height back to the start line.
  const drop = -lastY(segments) / SEG_LEN;
  addRoad(segments, 30, 30, 30, 0, drop);

  const rand = seedRandom(seed);
  for (let i = 8; i < segments.length; i += 2) {
    const side = rand() > 0.5 ? 1 : -1;
    addSprite(segments, i, circuit.scenery, side * (1.5 + rand() * 1.9), 0.9 + rand() * 0.9);
    if (rand() > 0.4) {
      addSprite(segments, i + 1, circuit.scenery, -side * (1.6 + rand() * 2.4), 0.8 + rand() * 1.1);
    }
    if (i % 36 === 0) addSprite(segments, i, 'board', side * 1.45, 1);
  }
  for (let i = 0; i < 6; i++) addSprite(segments, i, 'post', -1.25, 0.7);
  for (let i = 0; i < 6; i++) addSprite(segments, i, 'post', 1.25, 0.7);

  const trackLength = segments.length * SEG_LEN;
  return { circuit, segments, trackLength, map: buildMinimap(circuit) };
}

// Hand-drawn outline per circuit: recognisable from one screenshot.
const MAP_SHAPES = {
  solmar: [[0.18, 0.82], [0.1, 0.55], [0.24, 0.34], [0.46, 0.42], [0.58, 0.18], [0.82, 0.24], [0.9, 0.5], [0.72, 0.66], [0.8, 0.86], [0.52, 0.94], [0.34, 0.78]],
  velharbor: [[0.16, 0.86], [0.14, 0.4], [0.34, 0.22], [0.52, 0.38], [0.66, 0.16], [0.88, 0.3], [0.84, 0.58], [0.62, 0.7], [0.7, 0.9], [0.4, 0.94], [0.3, 0.74]],
  kestrel: [[0.2, 0.88], [0.36, 0.62], [0.2, 0.42], [0.4, 0.24], [0.62, 0.36], [0.8, 0.16], [0.92, 0.42], [0.74, 0.6], [0.86, 0.84], [0.56, 0.94], [0.38, 0.8]],
  dunmore: [[0.14, 0.7], [0.3, 0.34], [0.52, 0.46], [0.68, 0.2], [0.9, 0.34], [0.82, 0.62], [0.58, 0.72], [0.66, 0.92], [0.36, 0.9], [0.24, 0.86]],
};

// Densify the outline so car dots travel smoothly around the lap.
function buildMinimap(circuit) {
  const shape = MAP_SHAPES[circuit.id];
  const pts = [];
  for (let i = 0; i < shape.length; i++) {
    const [x1, y1] = shape[i];
    const [x2, y2] = shape[(i + 1) % shape.length];
    for (let s = 0; s < 24; s++) {
      pts.push({ x: x1 + (x2 - x1) * (s / 24), y: y1 + (y2 - y1) * (s / 24) });
    }
  }
  return pts;
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}
