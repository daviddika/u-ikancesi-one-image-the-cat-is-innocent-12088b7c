// The Cat Is Innocent — one frame, one clue, no caption.
//
// A haloed orange cat sits primly with its front paws together and its
// eyes politely looking the other way. Behind it, its tail sneaks out
// along the floor and the tip is still touching the first toppled red
// domino of a domino run that has fallen in a curve away from the cat,
// ending at three dominoes that are still standing. The alibi is the
// pose; the tail gives the whole game away.
//
// Everything is drawn with big flat shapes on a 1024x1024 canvas and
// encoded as a PNG with Node's standard library only (zlib for the
// image data). No network, no randomness, no clock: two runs produce
// byte-identical output. Shapes are rendered at double size and
// averaged down, which softens the edges without any image library.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SIZE = 1024; // the gate wants a 1024 by 1024 picture
const SS = 2; // supersampling factor, averaged away at the end
const W = SIZE * SS;

// --- palette: warm wall, teal floor, orange cat, red dominoes -------
const INK = [38, 50, 56]; // cartoon outline, almost-black blue-grey
const WALL = [247, 232, 201]; // warm cream
const HALO_GLOW = [255, 243, 205]; // pale spotlight behind the saint
const FLOOR = [20, 107, 107]; // deep teal
const FLOOR_DARK = [14, 82, 84];
const SHADOW = [11, 66, 68];
const CAT = [245, 155, 35]; // ginger
const CAT_DARK = [214, 116, 18]; // stripes
const CREAM = [255, 243, 214]; // muzzle, chest, paws
const PINK = [240, 120, 140]; // nose and inner ears
const GOLD = [255, 201, 60]; // the halo itself
const RED = [215, 38, 61]; // dominoes
const RED_DARK = [164, 22, 44];
const WHITE = [255, 255, 255];

// --- tiny rasteriser -------------------------------------------------
const px = new Uint8Array(W * W * 3);

function put(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

// All shape helpers take coordinates in the final 1024 space and scale
// internally, so the drawing below reads like a sketch on graph paper.
function eachPixel(x0, y0, x1, y1, test, c) {
  const ax = Math.max(0, Math.floor(x0 * SS));
  const bx = Math.min(W - 1, Math.ceil(x1 * SS));
  const ay = Math.max(0, Math.floor(y0 * SS));
  const by = Math.min(W - 1, Math.ceil(y1 * SS));
  for (let y = ay; y <= by; y++) {
    for (let x = ax; x <= bx; x++) {
      if (test(x / SS, y / SS)) put(x, y, c);
    }
  }
}

function rect(x, y, w, h, c) {
  eachPixel(x, y, x + w, y + h, (qx, qy) => qx >= x && qx < x + w && qy >= y && qy < y + h, c);
}

function ellipse(cx, cy, rx, ry, c) {
  eachPixel(cx - rx, cy - ry, cx + rx, cy + ry, (qx, qy) => {
    const dx = (qx - cx) / rx;
    const dy = (qy - cy) / ry;
    return dx * dx + dy * dy <= 1;
  }, c);
}

function circle(cx, cy, r, c) {
  ellipse(cx, cy, r, r, c);
}

// A ring: inside the outer ellipse, outside the inner one. For the halo.
function ellipseRing(cx, cy, rx, ry, thickness, c) {
  eachPixel(cx - rx, cy - ry, cx + rx, cy + ry, (qx, qy) => {
    const dx = (qx - cx) / rx;
    const dy = (qy - cy) / ry;
    const d = dx * dx + dy * dy;
    const inner = 1 - thickness / Math.min(rx, ry);
    return d <= 1 && d >= inner * inner * 0.55;
  }, c);
}

function polygon(points, c) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  eachPixel(x0, y0, x1, y1, (qx, qy) => {
    // even-odd ray cast, plenty fast at this size
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if (yi > qy !== yj > qy && qx < ((xj - xi) * (qy - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }, c);
}

// A thick line with round ends: whiskers, stripes, the sneaky tail.
function capsule(x1, y1, x2, y2, r, c) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  eachPixel(Math.min(x1, x2) - r, Math.min(y1, y2) - r,
    Math.max(x1, x2) + r, Math.max(y1, y2) + r, (qx, qy) => {
      let t = ((qx - x1) * dx + (qy - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = qx - (x1 + t * dx);
      const ey = qy - (y1 + t * dy);
      return ex * ex + ey * ey <= r * r;
    }, c);
}

// A rectangle rotated about its centre: fallen dominoes, mostly.
function rotatedRect(cx, cy, w, h, angleDeg, c) {
  const a = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const reach = Math.hypot(w, h) / 2;
  eachPixel(cx - reach, cy - reach, cx + reach, cy + reach, (qx, qy) => {
    const dx = qx - cx;
    const dy = qy - cy;
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    return Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2;
  }, c);
}

// --- the room ---------------------------------------------------------
rect(0, 0, SIZE, 700, WALL);
rect(0, 700, SIZE, SIZE - 700, FLOOR);
rect(0, 688, SIZE, 14, FLOOR_DARK); // skirting board line
// floorboards, just enough to say "floor"
for (const y of [770, 850, 935]) rect(0, y, SIZE, 5, FLOOR_DARK);
// a pale spotlight disc behind the cat, like a saint in a painting
circle(345, 470, 330, HALO_GLOW);
// a plain arched window on the empty wall, just to balance the frame;
// it is scenery, not a second clue
rect(742, 150, 196, 330, INK);
circle(840, 162, 98, INK);
circle(840, 162, 86, [176, 216, 228]);
// the straight pane covers the lower half of the arch circle, leaving
// only the curved top of the frame showing
rect(754, 162, 172, 306, [176, 216, 228]);
rect(832, 84, 16, 384, INK);
rect(754, 300, 172, 14, INK);
circle(792, 232, 26, WHITE);
circle(822, 218, 32, WHITE);
circle(892, 244, 24, WHITE);

// --- dominoes ---------------------------------------------------------
// One domino, either standing tall or fallen flat. White pips and a
// centre divider are what make a red slab read as a domino at a glance.
function domino(cx, cy, scale, angleDeg, standing) {
  const w = (standing ? 52 : 118) * scale;
  const h = (standing ? 126 : 58) * scale;
  // soft shadow first, offset down-right
  rotatedRect(cx + 7, cy + 10, w, h, angleDeg, SHADOW);
  rotatedRect(cx, cy, w + 9, h + 9, angleDeg, INK); // outline
  rotatedRect(cx, cy, w, h, angleDeg, RED);
  const a = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  // local point -> canvas point
  const at = (lx, ly) => [cx + lx * cos - ly * sin, cy + lx * sin + ly * cos];
  // divider line across the middle
  const [dx1, dy1] = standing ? at(-w / 2 + 6, 0) : at(0, -h / 2 + 6);
  const [dx2, dy2] = standing ? at(w / 2 - 6, 0) : at(0, h / 2 - 6);
  capsule(dx1, dy1, dx2, dy2, 3.2 * scale, WHITE);
  // pips: three on one half, two on the other, in domino fashion
  const pipR = 7.5 * scale;
  const along = standing ? h / 4 : w / 4;
  const across = (standing ? w : h) / 4.4;
  const halves = [
    { centre: -along, spots: [[-across, -across * 1.5], [0, 0], [across, across * 1.5]] },
    { centre: along, spots: [[-across, -across * 1.2], [across, across * 1.2]] },
  ];
  for (const half of halves) {
    for (const [ox, oy] of half.spots) {
      const lx = standing ? ox : half.centre + oy * 0.55;
      const ly = standing ? half.centre + oy * 0.55 : ox;
      const [qx, qy] = at(lx, ly);
      circle(qx, qy, pipR, WHITE);
    }
  }
}

// The run: fallen flat near the cat, still standing at the far end, so
// the eye travels from the crime scene to the survivors. It curves up
// and to the right, shrinking a little with distance.
const fallen = [
  [682, 896, 1.0, -14],
  [782, 862, 0.96, -28],
  [862, 812, 0.92, -42],
  [920, 752, 0.88, -56],
];
for (const [x, y, s, a] of fallen) domino(x, y, s, a, false);
// three survivors further back on the floor, upright and unbothered
// (for now); their bases sit on the floorboards, not on the wall
domino(742, 688, 0.72, -3, true);
domino(812, 682, 0.72, 2, true);
domino(882, 688, 0.72, -2, true);
// one more fallen domino bridging the curve up to the survivors
domino(938, 688, 0.82, -70, false);

// --- the tail, sneaking ----------------------------------------------
// Drawn before the body so it slips out from behind, and its tip lands
// exactly on the first fallen domino. This is the whole confession.
const tailPath = [
  [470, 845], [545, 895], [610, 912], [662, 900],
];
for (let i = 0; i + 1 < tailPath.length; i++) {
  capsule(tailPath[i][0], tailPath[i][1], tailPath[i + 1][0], tailPath[i + 1][1], 30, INK);
}
for (let i = 0; i + 1 < tailPath.length; i++) {
  capsule(tailPath[i][0], tailPath[i][1], tailPath[i + 1][0], tailPath[i + 1][1], 23, CAT);
}
// tail stripes, out where everyone can see them
capsule(548, 872, 554, 916, 9, CAT_DARK);
capsule(604, 888, 606, 930, 9, CAT_DARK);

// --- the cat, perfectly innocent --------------------------------------
ellipse(345, 905, 235, 42, SHADOW); // ground shadow

// haunches and body: one big sitting pear shape with an ink outline
ellipse(345, 685, 202, 252, INK);
ellipse(345, 685, 190, 240, CAT);
ellipse(185, 800, 92, 128, INK);
ellipse(185, 800, 82, 118, CAT);
ellipse(505, 800, 92, 128, INK);
ellipse(505, 800, 82, 118, CAT);
// cream chest
ellipse(345, 720, 108, 178, CREAM);

// ears, with pink inners
polygon([[228, 330], [205, 150], [345, 245]], INK);
polygon([[462, 330], [485, 150], [345, 245]], INK);
polygon([[235, 312], [222, 185], [322, 252]], CAT);
polygon([[455, 312], [468, 185], [368, 252]], CAT);
polygon([[242, 288], [236, 212], [300, 254]], PINK);
polygon([[448, 288], [454, 212], [390, 254]], PINK);

// head
circle(345, 385, 172, INK);
circle(345, 385, 160, CAT);
// forehead stripes
capsule(345, 238, 345, 292, 10, CAT_DARK);
capsule(288, 250, 300, 300, 9, CAT_DARK);
capsule(402, 250, 390, 300, 9, CAT_DARK);
// cheek stripes
capsule(196, 430, 248, 442, 8, CAT_DARK);
capsule(494, 430, 442, 442, 8, CAT_DARK);

// the halo, floating just above the ears, slightly too proud of itself
ellipseRing(345, 128, 118, 34, 17, INK);
ellipseRing(345, 128, 112, 30, 13, GOLD);

// muzzle
ellipse(345, 478, 104, 72, CREAM);

// eyes: wide, saintly, and looking firmly away from the dominoes
ellipse(278, 398, 40, 48, INK);
ellipse(412, 398, 40, 48, INK);
ellipse(278, 398, 34, 42, WHITE);
ellipse(412, 398, 34, 42, WHITE);
// pupils pushed to the far side, away from the evidence
circle(260, 392, 17, INK);
circle(394, 392, 17, INK);
circle(254, 384, 6, WHITE);
circle(388, 384, 6, WHITE);
// brows arched high and saintly: who, me?
capsule(242, 332, 278, 314, 6.5, INK);
capsule(278, 314, 314, 326, 6.5, INK);
capsule(448, 332, 412, 314, 6.5, INK);
capsule(412, 314, 376, 326, 6.5, INK);

// nose and a small, blameless mouth
polygon([[322, 452], [368, 452], [345, 478]], PINK);
capsule(345, 478, 345, 494, 5, INK);
capsule(345, 494, 322, 506, 5, INK);
capsule(345, 494, 368, 506, 5, INK);

// whiskers
capsule(238, 468, 128, 448, 4.5, INK);
capsule(238, 492, 132, 500, 4.5, INK);
capsule(452, 468, 562, 448, 4.5, INK);
capsule(452, 492, 558, 500, 4.5, INK);

// front legs straight down, paws pressed neatly together — a cat with
// nothing to hide keeps its paws where everyone can see them
ellipse(300, 790, 44, 128, INK);
ellipse(390, 790, 44, 128, INK);
ellipse(300, 790, 36, 120, CAT);
ellipse(390, 790, 36, 120, CAT);
ellipse(298, 912, 56, 34, INK);
ellipse(392, 912, 56, 34, INK);
ellipse(298, 912, 48, 27, CREAM);
ellipse(392, 912, 48, 27, CREAM);
// toe lines
capsule(282, 894, 282, 922, 4, INK);
capsule(314, 894, 314, 922, 4, INK);
capsule(376, 894, 376, 922, 4, INK);
capsule(408, 894, 408, 922, 4, INK);

// --- downsample and encode as PNG -------------------------------------
const raw = Buffer.alloc(SIZE * (1 + SIZE * 3));
for (let y = 0; y < SIZE; y++) {
  const row = y * (1 + SIZE * 3);
  raw[row] = 0; // filter: none, every row, so output is stable
  for (let x = 0; x < SIZE; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          sum += px[((y * SS + dy) * W + (x * SS + dx)) * 3 + ch];
        }
      }
      raw[row + 1 + x * 3 + ch] = Math.round(sum / (SS * SS));
    }
  }
}

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // colour type: truecolour RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

// the gate: a whole PNG, 1024 by 1024, at most 1 MiB
if (png.length > 1048576) {
  throw new Error("entry.png would exceed the 1 MiB gate");
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log("wrote entry.png " + SIZE + "x" + SIZE + " " + png.length + " bytes");
