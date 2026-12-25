// Draws the dithered artwork in public/dither. Run with: node scripts/dither.mjs
// Masks are white dots on nothing, so CSS gives them their colour. The pint has colours of its own.
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const OUT = new URL("../public/dither/", import.meta.url);

function save(name, width, height, pixel) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const colour = pixel(x, y);
      if (colour) raw.set([...colour, 255], y * (1 + width * 4) + 1 + x * 4);
    }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 6, 0, 0, 0], 8);
  writeFileSync(new URL(name, OUT), Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]));
}

/** Threshold of an ordered (Bayer) 8 by 8 screen, between 0 and 1. */
function bayer(x, y) {
  let value = 0;
  for (let bit = 0; bit < 3; bit++) {
    const [a, b] = [(x >> bit) & 1, (y >> bit) & 1];
    value = value * 4 + ((a ^ b) * 2 + b);
  }
  return (value + 0.5) / 64;
}
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (from, to, v) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
const WHITE = [255, 255, 255];
const mask = (name, w, h, density) => save(name, w, h, (x, y) => (density(x, y) > bayer(x, y) ? WHITE : null));

// Shade on a round mat, lit from the top left. One size per mat size, so that a dot is always 2 CSS pixels.
for (const n of [20, 28, 32, 44, 56, 112])
  mask(`ball-${n}.png`, n, n, (x, y) => {
    const [u, v] = [((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1];
    return Math.hypot(u, v) > 1 ? 0 : smooth(0.75, 1.55, Math.hypot(u + 0.42, v + 0.42)) * 0.95;
  });

// Fades that repeat along the other axis: dense at the top, and dense at the right.
mask("fade-down.png", 8, 40, (_, y) => (1 - (y + 0.5) / 40) ** 1.25);
// The lower edge of the ink bar on top of every screen.
mask("edge.png", 8, 16, (_, y) => 1 - (y + 0.5) / 16);
mask("fade-right.png", 96, 8, (x) => ((x + 0.5) / 96) ** 1.6 * 0.9);
// Light pooling around the mat on the right of a slide.
mask("pool.png", 192, 108, (x, y) => (1 - smooth(20, 92, Math.hypot(x - 172, (y - 60) * 1.05))) * 0.8);

// The pint: a small ray-marched scene, quantised to a few inks.
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const RAMPS = {
  beer: ["#a63d12", "#e8801a", "#ffc42e", "#ffe9a8"],
  foam: ["#8d7fd6", "#cfcae6", "#ffffff"],
  mat: ["#6f0f2c", "#d92b4b", "#f2647c"],
  ring: ["#cfcae6", "#ffffff"],
  glass: [null, "#4634a6", "#a5d8f7", "#ffffff"],
};
for (const key in RAMPS) RAMPS[key] = RAMPS[key].map((c) => c && rgb(c));

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => a.map((v) => v / Math.hypot(...a));
const HEIGHT = 2.5;
const FOAM_FROM = 1.98;
const radius = (y) => 0.62 + 0.1 * y + 0.05 * smooth(1.5, 2.2, y);
const cylinder = (p, r, from, to) => {
  const [d, h] = [Math.hypot(p[0], p[2]) - r, Math.max(from - p[1], p[1] - to)];
  return Math.min(Math.max(d, h), 0) + Math.hypot(Math.max(d, 0), Math.max(h, 0));
};
const FROTH = [[-0.5, 2.55, 0.42, 0.3], [0.1, 2.62, 0.45, 0.36], [0.55, 2.54, 0.3, 0.3], [-0.15, 2.7, -0.1, 0.4], [0.45, 2.62, -0.35, 0.32], [-0.6, 2.56, -0.2, 0.3], [0.74, 2.38, 0.42, 0.2], [0.78, 2.2, 0.42, 0.13]];

const scene = (full) => (p) => {
  const glass = cylinder(p, radius(p[1]), 0.06, HEIGHT) * 0.9;
  const froth = full ? Math.min(...FROTH.map(([x, y, z, r]) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) - r)) : Infinity;
  const mat = cylinder(p, 1.3, 0, 0.06);
  const least = Math.min(glass, froth, mat);
  return [least, least === mat ? "mat" : least === froth ? "froth" : "glass"];
};

function pint(name, full, w, h) {
  const at = scene(full);
  const [eye, target] = [[0, 3.7, 8.2], [0, 1.42, 0]];
  const forward = unit(add(target, eye, -1));
  const right = [1, 0, 0];
  const up = [0, -forward[2], forward[1]];
  const light = unit([-0.75, 0.75, 0.65]);
  save(name, w, h, (px, py) => {
    const [u, v] = [((px + 0.5) / w - 0.5) * (w / h), 0.5 - (py + 0.5) / h];
    const ray = unit(add(add(forward, right, u * 0.42), up, v * 0.42));
    let [t, what] = [5, null];
    for (let i = 0; i < 160 && t < 13; i++) {
      const [d, kind] = at(add(eye, ray, t));
      if (d < 0.002) { what = kind; break; }
      t += d * 0.8;
    }
    if (!what) return null;
    const p = add(eye, ray, t);
    const e = 0.004;
    const n = unit([0, 1, 2].map((i) => {
      const step = [0, 0, 0].with(i, e);
      return at(add(p, step))[0] - at(add(p, step, -1))[0];
    }));
    const lit = Math.max(0, dot(n, light));
    const side = Math.atan2(n[0], n[2]);
    const shine = Math.max(smooth(0.13, 0, Math.abs(side + 0.62)), 0.5 * smooth(0.06, 0, Math.abs(side - 0.85)));

    let ramp, value;
    if (what === "mat") {
      const r = Math.hypot(p[0], p[2]);
      // The glass throws its shadow away from the light.
      const shadow = p[1] > 0.05 ? smooth(0.95, 0.6, Math.hypot(p[0] - 0.4, p[2] + 0.25)) : 1;
      ramp = r > 1.08 && r < 1.17 && p[1] > 0.05 ? RAMPS.ring : RAMPS.mat;
      value = 0.62 + p[0] * -0.16 - shadow * 0.62;
    } else if (what === "froth" || (full && p[1] > FOAM_FROM + 0.05 * Math.sin(side * 5))) {
      ramp = RAMPS.foam;
      value = 0.15 + lit * 0.95 + (what === "glass" ? shine * 0.4 : 0);
    } else if (full && p[1] > 0.22) {
      ramp = RAMPS.beer;
      const glow = Math.cos(side) ** 0.8;
      value = 0.02 + glow * 0.5 + 0.16 * (p[1] / HEIGHT) - 0.2 * smooth(0.1, 1.3, side) + shine * 0.55;
    } else if (n[1] > 0.7) {
      // Looking into the empty glass: a rim and the dark inside.
      ramp = RAMPS.glass;
      value = Math.hypot(p[0], p[2]) > radius(HEIGHT) - 0.07 ? 0.86 : 0.2 + p[0] * 0.12;
    } else {
      ramp = RAMPS.glass;
      const edge = 1 - Math.abs(dot(n, ray));
      value = 0.16 + edge ** 3 * 0.55 + shine * 0.75 + smooth(0.24, 0.1, p[1]) * 0.3;
    }
    const level = clamp(value) * (ramp.length - 1);
    return ramp[Math.min(ramp.length - 1, Math.floor(level + bayer(px, py)))];
  });
}
pint("pint-full.png", true, 128, 160);
pint("pint-empty.png", false, 128, 160);
