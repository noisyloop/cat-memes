import { hash2, mulberry32 } from './rng';
import type { CoatOption, Creature } from './traits';

export const SIZE = 48;
const CX = 24;
const OUTLINE = '#1b1020';

export type SpeciesId = 'cat' | 'dog' | 'fox' | 'bunny' | 'panda' | 'frog';
export interface SpeciesInfo { id: SpeciesId; name: string; emoji: string }
export const SPECIES: SpeciesInfo[] = [
  { id: 'cat', name: 'Cat', emoji: '🐱' },
  { id: 'dog', name: 'Dog', emoji: '🐶' },
  { id: 'fox', name: 'Fox', emoji: '🦊' },
  { id: 'bunny', name: 'Bunny', emoji: '🐰' },
  { id: 'panda', name: 'Panda', emoji: '🐼' },
  { id: 'frog', name: 'Frog', emoji: '🐸' },
];

type Paint = string | ((x: number, y: number) => string);

/** A 48×48 sheet of pixels. null = transparent. */
class Layer {
  px: (string | null)[] = new Array(SIZE * SIZE).fill(null);
  set(x: number, y: number, c: string | null) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    this.px[y * SIZE + x] = c;
  }
  get(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return null;
    return this.px[y * SIZE + x];
  }
  has(x: number, y: number) { return this.get(x, y) !== null; }
  paint(x: number, y: number, p: Paint) { this.set(x, y, typeof p === 'string' ? p : p(x, y)); }

  rect(x0: number, y0: number, x1: number, y1: number, p: Paint) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.paint(x, y, p);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, p: Paint) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / (rx + 0.5), dy = (y - cy) / (ry + 0.5);
        if (dx * dx + dy * dy <= 1) this.paint(x, y, p);
      }
  }
  ring(cx: number, cy: number, rx: number, ry: number, p: Paint) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const d = Math.hypot((x - cx) / (rx + 0.5), (y - cy) / (ry + 0.5));
        const inner = Math.hypot((x - cx) / Math.max(rx - 0.5, 0.1), (y - cy) / Math.max(ry - 0.5, 0.1));
        if (d <= 1 && inner > 1) this.paint(x, y, p);
      }
  }
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, p: Paint) {
    const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx));
    const minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
    const e = (x0: number, y0: number, x1: number, y1: number, x: number, y: number) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const w0 = e(bx, by, cx, cy, x, y), w1 = e(cx, cy, ax, ay, x, y), w2 = e(ax, ay, bx, by, x, y);
        if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) this.paint(x, y, p);
      }
  }
  line(x0: number, y0: number, x1: number, y1: number, p: Paint) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) this.paint(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, p);
  }
  /** Copy this layer on top of `dst`, adding a 1px outline around it. */
  stampOnto(dst: Layer, outline: string | null = OUTLINE) {
    if (outline) {
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
          if (this.has(x, y)) continue;
          if (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1)) dst.set(x, y, outline);
        }
    }
    for (let i = 0; i < this.px.length; i++) if (this.px[i] !== null) dst.px[i] = this.px[i];
  }
}

// ---------- colour helpers ----------

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
function hsl(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

// ---------- species geometry ----------

interface Geo {
  headCx: number; headCy: number; headRx: number; headRy: number;
  eyeY: number; eyeDx: number; mouthY: number; hatY: number;
}
const GEO: Record<SpeciesId, Geo> = {
  cat: { headCx: CX, headCy: 26, headRx: 13, headRy: 11, eyeY: 25, eyeDx: 6, mouthY: 31, hatY: 16 },
  dog: { headCx: CX, headCy: 26, headRx: 13, headRy: 12, eyeY: 24, eyeDx: 6, mouthY: 33, hatY: 15 },
  fox: { headCx: CX, headCy: 27, headRx: 14, headRy: 10, eyeY: 25, eyeDx: 6, mouthY: 37, hatY: 18 },
  bunny: { headCx: CX, headCy: 28, headRx: 12, headRy: 10, eyeY: 26, eyeDx: 5, mouthY: 32, hatY: 19 },
  panda: { headCx: CX, headCy: 27, headRx: 14, headRy: 12, eyeY: 26, eyeDx: 6, mouthY: 33, hatY: 16 },
  frog: { headCx: CX, headCy: 29, headRx: 16, headRy: 10, eyeY: 19, eyeDx: 8, mouthY: 32, hatY: 15 },
};

type Part = 'head' | 'body' | 'ear' | 'muzzle';
type Fur = (x: number, y: number, part?: Part) => string;

function makeFur(coat: CoatOption, pattern: string, geo: Geo, seed: number): Fur {
  const rng = mulberry32(seed ^ 0x51ed270b);
  const spots = Array.from({ length: 9 }, () => ({ x: 8 + rng() * 32, y: 12 + rng() * 34, r: 1.5 + rng() * 2.5 }));
  const patches = Array.from({ length: 5 }, (_, i) => ({ x: 8 + rng() * 32, y: 10 + rng() * 34, r: 4 + rng() * 4, c: i % 2 }));
  const calicoA = '#f09a3e', calicoB = '#2e2833';

  return (x, y, part = 'head') => {
    let c = coat.base;
    if (coat.id === 'galaxy' && hash2(x, y, seed) > 0.93) return hash2(x, y, 7) > 0.5 ? '#ffffff' : '#ffe08a';
    switch (pattern) {
      case 'tabby': {
        const band = (y + Math.abs(x - CX) * 0.6) % 5;
        if (band < 1.2 && (y < geo.headCy - 3 || part === 'body' || Math.abs(x - CX) > 7)) c = coat.dark;
        break;
      }
      case 'spotted':
        if (spots.some((s) => Math.hypot(x - s.x, y - s.y) < s.r)) c = coat.dark;
        break;
      case 'tuxedo':
        if ((part === 'head' && y > geo.headCy + 2 && Math.abs(x - CX) < 7) || (part === 'body' && Math.abs(x - CX) < 6) || part === 'muzzle')
          c = '#fbf7f2';
        break;
      case 'points': {
        const d = Math.hypot((x - geo.headCx) / geo.headRx, (y - geo.headCy) / geo.headRy);
        if (part === 'ear' || (part === 'head' && (d > 0.85 || (Math.abs(x - CX) < 4 && y > geo.headCy + 1))) || part === 'muzzle') c = coat.dark;
        else c = coat.light;
        break;
      }
      case 'calico': {
        c = '#fbf3ea';
        for (const p of patches) if (Math.hypot(x - p.x, y - p.y) < p.r) c = p.c ? calicoB : calicoA;
        if (coat.id !== 'white' && coat.id !== 'cream') c = c === '#fbf3ea' ? coat.light : c === calicoA ? coat.base : coat.dark;
        break;
      }
      case 'gradient':
        c = mix(coat.dark, coat.light, Math.max(0, Math.min(1, (y - 8) / 36)));
        break;
      case 'split':
        c = x < CX ? coat.base : coat.patch === '#1d1a22' ? coat.dark : coat.patch;
        break;
    }
    if (part === 'muzzle' && pattern !== 'points' && pattern !== 'tuxedo') c = coat.light;
    return c;
  };
}

function drawSpecies(L: Layer, sp: SpeciesId, g: Geo, fur: Fur, coat: CoatOption) {
  const ear: Paint = (x, y) => fur(x, y, 'ear');
  const head: Paint = (x, y) => fur(x, y, 'head');
  const muzzle: Paint = (x, y) => fur(x, y, 'muzzle');
  const pink = '#ff9eb5';
  const nose = '#2a1e2e';
  switch (sp) {
    case 'cat':
      L.tri(12, 22, 13, 6, 23, 15, ear); L.tri(36, 22, 35, 6, 25, 15, ear);
      L.tri(14, 18, 14, 10, 20, 15, pink); L.tri(34, 18, 34, 10, 28, 15, pink);
      L.ellipse(g.headCx, g.headCy, g.headRx, g.headRy, head);
      L.set(23, 29, pink); L.set(24, 29, pink); L.set(23, 30, '#e27a95'); L.set(24, 30, '#e27a95');
      break;
    case 'dog':
      L.ellipse(g.headCx, g.headCy, g.headRx, g.headRy, head);
      L.ellipse(g.headCx, 31, 6, 4, muzzle);
      L.ellipse(11, 26, 4, 9, coat.dark); L.ellipse(37, 26, 4, 9, coat.dark);
      L.rect(22, 29, 26, 30, nose); L.rect(23, 31, 25, 31, nose); L.set(23, 29, '#6b5a70');
      break;
    case 'fox':
      L.tri(9, 22, 11, 3, 21, 14, ear); L.tri(39, 22, 37, 3, 27, 14, ear);
      L.tri(11, 18, 12, 7, 18, 14, coat.dark); L.tri(37, 18, 36, 7, 30, 14, coat.dark);
      L.ellipse(g.headCx, g.headCy, g.headRx, g.headRy, head);
      L.tri(11, 28, 37, 28, 24, 38, head);
      L.tri(13, 29, 35, 29, 24, 38, muzzle);
      L.rect(23, 35, 25, 36, nose);
      break;
    case 'bunny':
      L.ellipse(19, 9, 3, 10, ear); L.ellipse(29, 9, 3, 10, ear);
      L.ellipse(19, 9, 1, 7, pink); L.ellipse(29, 9, 1, 7, pink);
      L.ellipse(g.headCx, g.headCy, g.headRx, g.headRy, head);
      L.ellipse(18, 31, 3, 2, muzzle); L.ellipse(30, 31, 3, 2, muzzle);
      L.set(23, 30, pink); L.set(24, 30, pink);
      break;
    case 'panda':
      L.ellipse(12, 16, 4, 4, coat.patch); L.ellipse(36, 16, 4, 4, coat.patch);
      L.ellipse(g.headCx, g.headCy, g.headRx, g.headRy, head);
      L.ellipse(g.headCx, 31, 5, 3, muzzle);
      L.ellipse(CX - g.eyeDx, g.eyeY, 4, 3, coat.patch); L.ellipse(CX + g.eyeDx, g.eyeY, 4, 3, coat.patch);
      L.rect(23, 30, 25, 30, nose); L.set(24, 31, nose);
      break;
    case 'frog':
      L.ellipse(16, 19, 5, 5, head); L.ellipse(32, 19, 5, 5, head);
      L.ellipse(g.headCx, g.headCy, g.headRx, g.headRy, head);
      L.ellipse(g.headCx, 34, 9, 3, muzzle);
      L.set(22, 27, nose); L.set(26, 27, nose);
      break;
  }
}

// ---------- face ----------

const IRIS: Record<string, string> = { amber: '#f2b632', green: '#5fd068', blue: '#4fa8ff' };

function drawEye(L: Layer, ex: number, ey: number, kind: string, side: -1 | 1, dark: string) {
  const white = '#ffffff';
  switch (kind) {
    case 'sleepy':
      L.rect(ex - 1, ey, ex + 1, ey, dark); L.set(ex - 2, ey - 1, dark); L.set(ex + 2, ey - 1, dark);
      break;
    case 'happy':
      L.set(ex - 1, ey, dark); L.set(ex, ey - 1, dark); L.set(ex + 1, ey, dark); L.set(ex - 2, ey + 1, dark); L.set(ex + 2, ey + 1, dark);
      break;
    case 'derp': {
      L.rect(ex - 2, ey - 2, ex + 1, ey + 1, white);
      const o = side < 0 ? [-1, 0] : [0, -1];
      L.rect(ex - 1 + o[0], ey - 1 + o[1], ex + o[0], ey + o[1], dark);
      break;
    }
    case 'hearts': {
      const r = '#ff3d6e';
      L.set(ex - 1, ey - 1, r); L.set(ex + 1, ey - 1, r); L.rect(ex - 2, ey, ex + 2, ey, r);
      L.rect(ex - 1, ey + 1, ex + 1, ey + 1, r); L.set(ex, ey + 2, r); L.set(ex - 2, ey - 1, r); L.set(ex + 2, ey - 1, r);
      break;
    }
    case 'starry': {
      const y = '#ffd84d';
      L.rect(ex - 2, ey, ex + 2, ey, y); L.rect(ex, ey - 2, ex, ey + 2, y); L.set(ex - 1, ey - 1, y); L.set(ex + 1, ey + 1, y); L.set(ex + 1, ey - 1, y); L.set(ex - 1, ey + 1, y);
      L.set(ex, ey, white);
      break;
    }
    case 'xx':
      for (let i = -1; i <= 1; i++) { L.set(ex + i, ey + i, dark); L.set(ex + i, ey - i, dark); }
      break;
    case 'diamond': {
      const c = '#7af2ff';
      L.set(ex, ey - 2, white); L.rect(ex - 1, ey - 1, ex + 1, ey - 1, c); L.rect(ex - 2, ey, ex + 2, ey, c); L.rect(ex - 1, ey + 1, ex + 1, ey + 1, '#3cc2d6'); L.set(ex, ey + 2, '#3cc2d6');
      L.set(ex - 1, ey - 1, white);
      break;
    }
    case 'laser':
      L.rect(ex - 1, ey - 1, ex + 1, ey + 1, '#ff2a2a'); L.set(ex, ey, '#fff2f2');
      break;
    case 'galaxy': {
      L.rect(ex - 1, ey - 1, ex + 1, ey + 1, '#3b1f7a');
      L.set(ex - 1, ey - 1, '#ff7af6'); L.set(ex + 1, ey, '#7af2ff'); L.set(ex, ey + 1, '#ffffff');
      L.set(ex - 2, ey, '#3b1f7a'); L.set(ex + 2, ey, '#3b1f7a'); L.set(ex, ey - 2, '#3b1f7a');
      break;
    }
    default: {
      const iris = kind === 'hetero' ? (side < 0 ? IRIS.blue : IRIS.amber) : IRIS[kind] ?? IRIS.amber;
      L.rect(ex - 1, ey - 1, ex + 1, ey + 1, iris);
      L.rect(ex, ey - 1, ex, ey + 1, dark);
      L.set(ex - 1, ey - 1, white);
    }
  }
}

function drawMouth(L: Layer, y: number, kind: string, sp: SpeciesId, d = '#1b1020') {
  const pink = '#ff6f91', white = '#ffffff';
  const w3 = () => { L.set(22, y, d); L.set(23, y + 1, d); L.set(24, y, d); L.set(25, y + 1, d); L.set(26, y, d); };
  switch (kind) {
    case 'w': w3(); break;
    case 'smile': L.set(21, y, d); L.rect(22, y + 1, 26, y + 1, d); L.set(27, y, d); break;
    case 'blep': w3(); L.rect(24, y + 1, 24, y + 2, pink); L.set(25, y + 2, pink); break;
    case 'flat': L.rect(22, y + 1, 26, y + 1, d); break;
    case 'fangs': w3(); L.set(22, y + 1, white); L.set(26, y + 1, white); break;
    case 'shocked': L.rect(23, y, 25, y + 2, d); L.set(24, y + 1, pink); break;
    case 'grin': L.rect(21, y, 27, y + 2, d); L.rect(22, y, 26, y, white); L.rect(23, y + 2, 25, y + 2, pink); break;
    case 'frown': L.set(21, y + 2, d); L.rect(22, y + 1, 26, y + 1, d); L.set(27, y + 2, d); break;
    case 'gum': L.set(22, y, d); L.set(23, y + 1, d); L.ellipse(26, y + 2, 3, 3, '#ff8fcf'); L.set(25, y + 1, '#ffd3ee'); break;
    case 'fish':
      w3();
      L.ellipse(29, y + 2, 3, 1.5, '#7fb4d9'); L.tri(32, y + 2, 35, y, 35, y + 4, '#5a8fb8'); L.set(27, y + 2, d);
      break;
    case 'pizza':
      w3();
      L.tri(26, y + 1, 34, y - 1, 33, y + 5, '#ffc94d'); L.line(34, y - 1, 33, y + 5, '#c97a2c');
      L.set(30, y + 1, '#d9372b'); L.set(32, y + 2, '#d9372b'); L.set(31, y + 3, '#d9372b');
      break;
  }
  if (sp === 'bunny' && kind !== 'grin' && kind !== 'shocked') { L.rect(23, y + 2, 24, y + 3, white); L.set(24, y + 3, '#e6e0e8'); }
}

// ---------- accessories ----------

function drawHeadwear(L: Layer, kind: string, g: Geo) {
  const t = g.hatY;
  switch (kind) {
    case 'beanie':
      L.ellipse(CX, t, 11, 6, '#e8505b'); L.rect(13, t, 35, t + 2, '#b8323d');
      for (let x = 14; x <= 34; x += 2) L.set(x, t + 1, '#d9434e');
      L.ellipse(CX, t - 7, 2, 2, '#fff1e0');
      // clear below cuff
      for (let y = t + 3; y < SIZE; y++) for (let x = 0; x < SIZE; x++) L.set(x, y, null);
      break;
    case 'cap':
      L.ellipse(CX, t, 11, 6, '#3d6dd8'); L.rect(24, t, 41, t + 1, '#2a4fa8');
      for (let y = t + 2; y < SIZE; y++) for (let x = 0; x < SIZE; x++) L.set(x, y, null);
      L.set(CX, t - 6, '#ffd166'); L.rect(18, t - 3, 20, t - 2, '#ffffff');
      break;
    case 'flower':
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) L.ellipse(33 + dx, t - 1 + dy, 1.5, 1.5, '#ff8fcf');
      L.ellipse(33, t - 1, 1, 1, '#ffd84d');
      L.set(31, t + 2, '#5fd068'); L.set(30, t + 3, '#5fd068');
      break;
    case 'party':
      L.tri(CX, t - 14, 17, t + 1, 31, t + 1, (x, y) => ((y + x) % 4 < 2 ? '#7af2ff' : '#ff6f91'));
      L.ellipse(CX, t - 15, 2, 2, '#ffd84d');
      break;
    case 'headphones':
      L.ring(CX, g.headCy - 1, g.headRx + 1, g.headRy + 2, '#2b2b38');
      for (let y = g.headCy - 1; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (L.get(x, y) === '#2b2b38') L.set(x, y, null);
      L.rect(CX - g.headRx - 3, g.headCy - 4, CX - g.headRx + 1, g.headCy + 3, '#ff6b5c');
      L.rect(CX + g.headRx - 1, g.headCy - 4, CX + g.headRx + 3, g.headCy + 3, '#ff6b5c');
      L.rect(CX - g.headRx - 2, g.headCy - 3, CX - g.headRx - 1, g.headCy + 2, '#ffd166');
      L.rect(CX + g.headRx + 1, g.headCy - 3, CX + g.headRx + 2, g.headCy + 2, '#ffd166');
      break;
    case 'tophat':
      L.rect(17, t - 12, 31, t, '#24202b'); L.rect(17, t - 3, 31, t - 2, '#d9372b'); L.rect(12, t, 36, t + 1, '#24202b');
      L.rect(18, t - 11, 18, t - 5, '#4a4356');
      break;
    case 'horns':
      L.tri(13, t + 1, 15, t - 7, 19, t + 1, '#d9372b'); L.tri(35, t + 1, 33, t - 7, 29, t + 1, '#d9372b');
      L.set(15, t - 5, '#ff6b5c'); L.set(33, t - 5, '#ff6b5c');
      break;
    case 'propeller':
      L.ellipse(CX, t, 10, 5, (x) => (Math.floor((x - 14) / 4) % 3 === 0 ? '#ffd166' : Math.floor((x - 14) / 4) % 3 === 1 ? '#e8505b' : '#3d6dd8'));
      for (let y = t + 1; y < SIZE; y++) for (let x = 0; x < SIZE; x++) L.set(x, y, null);
      L.rect(CX, t - 8, CX, t - 5, '#24202b'); L.rect(CX - 6, t - 9, CX - 1, t - 8, '#ff6b5c'); L.rect(CX + 1, t - 9, CX + 6, t - 8, '#5fd068');
      break;
    case 'wizard':
      L.tri(CX + 4, t - 16, 14, t, 34, t, '#4b2fa8'); L.rect(11, t, 37, t + 1, '#3a2385');
      L.set(22, t - 6, '#ffd84d'); L.set(26, t - 3, '#ffd84d'); L.set(25, t - 10, '#ffffff'); L.set(19, t - 2, '#ffffff');
      break;
    case 'crown':
      L.rect(16, t - 3, 32, t + 1, '#f5c542');
      for (const x of [16, 20, 24, 28, 32]) L.tri(x - 2, t - 3, x, t - 8, x + 2, t - 3, '#f5c542');
      L.rect(16, t, 32, t, '#b8861b');
      L.set(20, t - 2, '#e8505b'); L.set(24, t - 2, '#4fa8ff'); L.set(28, t - 2, '#5fd068');
      break;
  }
}

function drawHalo(L: Layer, g: Geo) {
  L.ring(CX, g.hatY - 8, 9, 2, '#ffe680');
}

function drawEyewear(L: Layer, kind: string, g: Geo) {
  const lx = CX - g.eyeDx, rx = CX + g.eyeDx, y = g.eyeY;
  const frame = '#24202b';
  switch (kind) {
    case 'round':
      L.ring(lx, y, 3, 3, frame); L.ring(rx, y, 3, 3, frame); L.line(lx + 3, y - 1, rx - 3, y - 1, frame);
      L.line(lx - 4, y - 1, lx - 6, y - 2, frame); L.line(rx + 4, y - 1, rx + 6, y - 2, frame);
      break;
    case 'shades':
      L.rect(lx - 4, y - 2, rx + 4, y - 2, frame);
      L.rect(lx - 3, y - 1, lx + 3, y + 1, '#16131c'); L.rect(rx - 3, y - 1, rx + 3, y + 1, '#16131c');
      L.rect(lx - 2, y + 2, lx + 2, y + 2, '#16131c'); L.rect(rx - 2, y + 2, rx + 2, y + 2, '#16131c');
      L.set(lx - 2, y - 1, '#6d6578'); L.set(rx - 2, y - 1, '#6d6578');
      break;
    case '3d':
      L.rect(lx - 4, y - 2, rx + 4, y + 2, '#f4f1ea');
      L.rect(lx - 3, y - 1, lx + 3, y + 1, '#ff3d50'); L.rect(rx - 3, y - 1, rx + 3, y + 1, '#2fd5ff');
      break;
    case 'monocle':
      L.ring(rx, y, 3, 3, '#f5c542'); L.line(rx + 2, y + 3, rx + 5, y + 12, '#f5c542');
      break;
    case 'pixel':
      L.rect(lx - 4, y - 2, rx + 4, y - 1, '#000000');
      L.rect(lx - 3, y, lx + 2, y + 1, '#000000'); L.rect(rx - 2, y, rx + 3, y + 1, '#000000');
      L.set(lx - 2, y, '#ffffff'); L.set(lx - 1, y + 1, '#ffffff'); L.set(rx - 1, y, '#ffffff'); L.set(rx, y + 1, '#ffffff');
      break;
    case 'visor':
      L.rect(lx - 6, y - 2, rx + 6, y + 1, (x) => (x % 3 === 0 ? '#7af2ff' : '#2fd5ff'));
      L.rect(lx - 6, y + 2, rx + 6, y + 2, '#1b6f8a');
      break;
  }
}

function drawNeckwear(L: Layer, kind: string) {
  const y = 39;
  switch (kind) {
    case 'collar':
      L.rect(14, y, 34, y + 1, '#e8505b'); L.ellipse(CX, y + 3, 2, 2, '#f5c542'); L.set(CX, y + 4, '#7a5410'); L.set(CX - 1, y + 2, '#fff1a8');
      break;
    case 'bowtie':
      L.tri(CX, y + 2, 18, y - 1, 18, y + 5, '#e8505b'); L.tri(CX, y + 2, 30, y - 1, 30, y + 5, '#e8505b');
      L.rect(CX - 1, y + 1, CX + 1, y + 3, '#b8323d');
      break;
    case 'bandana':
      L.rect(14, y, 34, y + 1, '#d9372b'); L.tri(16, y + 1, 32, y + 1, CX, y + 8, '#d9372b');
      for (const [px, py] of [[20, y + 2], [26, y + 3], [23, y + 5], [29, y + 1], [18, y]]) L.set(px, py, '#ffffff');
      break;
    case 'scarf':
      L.rect(13, y - 1, 35, y + 2, (x) => (Math.floor(x / 3) % 2 ? '#5fd068' : '#fbf7f2'));
      L.rect(29, y + 2, 32, y + 9, (_x, yy) => (Math.floor(yy / 3) % 2 ? '#5fd068' : '#fbf7f2'));
      break;
    case 'pearls':
      for (let x = 15; x <= 33; x += 2) L.set(x, y + 1 + Math.round(Math.abs(x - CX) < 5 ? 1 : 0), '#fbf7f2');
      break;
    case 'chain':
      for (let x = 15; x <= 33; x++) L.set(x, y + 1 + (Math.abs(x - CX) < 6 ? 1 : 0) + (Math.abs(x - CX) < 2 ? 1 : 0), x % 2 ? '#f5c542' : '#b8861b');
      L.rect(CX - 2, y + 4, CX + 2, y + 8, '#f5c542'); L.rect(CX - 1, y + 5, CX + 1, y + 7, '#b8861b'); L.set(CX, y + 6, '#fff1a8');
      break;
  }
}

// ---------- background & aura ----------

const SOLID_BG: Record<string, [string, string]> = {
  sky: ['#9fd8ff', '#7cc4f2'], peach: ['#ffc9a8', '#ffb38c'], mint: ['#b5f0d6', '#94e0c0'],
  lilac: ['#d6c2ff', '#c0a6f5'], lemon: ['#fff2a1', '#ffe577'], slate: ['#5b6478', '#4a5266'],
};
const GRADIENTS: [string, string][] = [['#ff9a9e', '#fad0c4'], ['#a18cd1', '#fbc2eb'], ['#84fab0', '#8fd3f4'], ['#f6d365', '#fda085'], ['#30cfd0', '#330867']];

function drawBackground(L: Layer, kind: string, seed: number) {
  const rng = mulberry32(seed ^ 0x2c1b3c6d);
  const pal = Object.values(SOLID_BG)[Math.floor(rng() * 6)];
  const all = (fn: (x: number, y: number) => string) => L.rect(0, 0, SIZE - 1, SIZE - 1, fn);
  switch (kind) {
    case 'gradient': {
      const [a, b] = GRADIENTS[Math.floor(rng() * GRADIENTS.length)];
      all((_x, y) => mix(a, b, Math.round((y / (SIZE - 1)) * 8) / 8));
      break;
    }
    case 'polka': all((x, y) => ((x + (Math.floor(y / 6) % 2) * 3) % 6 < 2 && y % 6 < 2 ? pal[1] : pal[0])); break;
    case 'stripes': all((x, y) => ((x + y) % 8 < 4 ? pal[0] : pal[1])); break;
    case 'checker': all((x, y) => ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? '#2a2433' : '#efe8f5')); break;
    case 'sunburst':
      all((x, y) => (Math.floor(((Math.atan2(y - 26, x - CX) + Math.PI) / (2 * Math.PI)) * 16) % 2 ? '#ffd166' : '#ff9f43'));
      break;
    case 'starfield':
      all((x, y) => {
        const h = hash2(x, y, seed);
        return h > 0.97 ? '#ffffff' : h > 0.955 ? '#ffe08a' : mix('#0b0a24', '#2a1658', y / SIZE);
      });
      L.ellipse(40, 8, 3, 3, '#ff9e6b'); L.set(39, 7, '#ffd0a8');
      break;
    case 'vaporwave':
      all((x, y) => {
        if (y < 30) {
          if (Math.hypot(x - CX, y - 22) < 12 && !(y > 20 && y % 3 === 0)) return mix('#ffd166', '#ff4fa3', (y - 10) / 14);
          return mix('#2b0b4f', '#ff4fa3', y / 30);
        }
        return (x - CX) % 6 === 0 || Math.round(Math.pow(y - 29, 1.4)) % 5 === 0 ? '#ff4fd8' : '#1a0636';
      });
      break;
    case 'holo':
      all((x, y) => hsl(((x + y) * 7.5 + hash2(x, y, 3) * 10) % 360, 85, 78));
      break;
    default: {
      const [a, b] = SOLID_BG[kind] ?? SOLID_BG.sky;
      all((x, y) => (hash2(x, y, 11) > 0.985 ? b : a));
    }
  }
}

function dist(mask: Layer, x: number, y: number, max: number): number {
  let best = Infinity;
  for (let dy = -max; dy <= max; dy++)
    for (let dx = -max; dx <= max; dx++) if (mask.has(x + dx, y + dy)) best = Math.min(best, Math.hypot(dx, dy));
  return best;
}

function drawAura(dst: Layer, mask: Layer, kind: string, seed: number) {
  if (kind === 'none' || kind === 'glitch') return;
  const rng = mulberry32(seed ^ 0x7f4a7c15);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      if (mask.has(x, y)) continue;
      const d = dist(mask, x, y, 4);
      if (kind === 'fire' && d <= 3.2) {
        const flick = hash2(x, Math.floor(y / 2), seed) * 1.4;
        if (d < 1.5 + flick) dst.set(x, y, d < 2 ? '#ffe066' : '#ff7b2e');
      } else if (kind === 'rainbow' && d <= 2.5) {
        dst.set(x, y, hsl(((Math.atan2(y - 26, x - CX) + Math.PI) * 180) / Math.PI, 90, 65));
      } else if (kind === 'celestial' && d <= 2.5) {
        dst.set(x, y, d < 1.8 ? '#e6d8ff' : '#a98bff');
      }
    }
  if (kind === 'sparkles' || kind === 'celestial') {
    const c = kind === 'sparkles' ? '#ffffff' : '#ffe680';
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(rng() * SIZE), y = Math.floor(rng() * SIZE);
      if (mask.has(x, y) || dist(mask, x, y, 2) < 2) continue;
      dst.set(x, y, c); dst.set(x - 1, y, c); dst.set(x + 1, y, c); dst.set(x, y - 1, c); dst.set(x, y + 1, c);
    }
  }
}

function glitch(px: (string | null)[], seed: number): (string | null)[] {
  const rng = mulberry32(seed ^ 0x1d872b41);
  const out = px.slice();
  for (let n = 0; n < 6; n++) {
    const y0 = Math.floor(rng() * SIZE), h = 1 + Math.floor(rng() * 3), shift = Math.floor(rng() * 7) - 3;
    for (let y = y0; y < Math.min(SIZE, y0 + h); y++)
      for (let x = 0; x < SIZE; x++) {
        const sx = (x - shift + SIZE) % SIZE;
        out[y * SIZE + x] = px[y * SIZE + sx];
      }
  }
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rng() * SIZE), y = Math.floor(rng() * SIZE);
    out[y * SIZE + x] = rng() > 0.5 ? '#ff2bd6' : '#2bfff0';
  }
  return out;
}

/** Dark lines on light fur, light lines on dark fur. */
function inkOn(under: string | null): string {
  if (!under) return OUTLINE;
  const [r, g, b] = hexToRgb(under);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 80 ? '#f1e8f7' : OUTLINE;
}

// ---------- public ----------

/** Render a creature into a flat 48×48 array of hex colours. Pure, deterministic. */
export function renderGrid(c: Creature, species: SpeciesId): string[] {
  const g = GEO[species];
  const { traits: tr, seed } = c;
  const fur = makeFur(tr.coat, tr.pattern.id, g, seed);

  const out = new Layer();
  drawBackground(out, tr.background.id, seed);

  const body = new Layer();
  body.ellipse(CX, 51, 15, 12, (x, y) => fur(x, y, 'body'));
  drawSpecies(body, species, g, fur, tr.coat);

  drawAura(out, body, tr.aura.id, seed);
  body.stampOnto(out);

  const face = new Layer();
  drawEye(face, CX - g.eyeDx, g.eyeY, tr.eyes.id, -1, inkOn(out.get(CX - g.eyeDx, g.eyeY)));
  drawEye(face, CX + g.eyeDx, g.eyeY, tr.eyes.id, 1, inkOn(out.get(CX + g.eyeDx, g.eyeY)));
  drawMouth(face, g.mouthY, tr.mouth.id, species, inkOn(out.get(CX, g.mouthY + 1)));
  face.stampOnto(out, null);
  if (['fish', 'pizza', 'gum'].includes(tr.mouth.id)) {
    // give props an outline so they pop off the fur
    const prop = new Layer();
    drawMouth(prop, g.mouthY, tr.mouth.id, species);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < 27; x++) prop.set(x, y, null);
    prop.stampOnto(out);
  }

  if (species === 'cat') {
    const w = '#f4eff8';
    out.line(10, 29, 5, 28, w); out.line(10, 31, 5, 32, w); out.line(38, 29, 43, 28, w); out.line(38, 31, 43, 32, w);
  }

  const neck = new Layer(); drawNeckwear(neck, tr.neckwear.id); neck.stampOnto(out);
  const eyes = new Layer(); drawEyewear(eyes, tr.eyewear.id, g); eyes.stampOnto(out, tr.eyewear.id === 'round' || tr.eyewear.id === 'monocle' ? null : OUTLINE);
  const hat = new Layer(); drawHeadwear(hat, tr.headwear.id, g); hat.stampOnto(out);
  if (tr.headwear.id === 'halo') { const h = new Layer(); drawHalo(h, g); h.stampOnto(out, '#fff8cc'); }

  if (tr.eyes.id === 'laser' && tr.eyewear.id === 'none') {
    for (const ex of [CX - g.eyeDx, CX + g.eyeDx]) {
      const dir = ex < CX ? -1 : 1;
      for (let i = 2; i < 30; i++) {
        const x = ex + dir * i, y = g.eyeY + Math.floor(i / 3);
        out.set(x, y, '#ff2a2a'); out.set(x, y - 1, i % 2 ? '#ff8a8a' : '#ff2a2a');
      }
    }
  }

  let px = out.px;
  if (tr.aura.id === 'glitch') px = glitch(px, seed);
  return px.map((p) => p ?? '#000000');
}

export function paintGrid(ctx: CanvasRenderingContext2D, grid: string[], x0: number, y0: number, size: number) {
  const s = size / SIZE;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      ctx.fillStyle = grid[y * SIZE + x];
      // overdraw by a hair to avoid seams at fractional scales
      ctx.fillRect(x0 + Math.floor(x * s), y0 + Math.floor(y * s), Math.ceil(s) + 1, Math.ceil(s) + 1);
    }
}

export function speciesName(id: SpeciesId): string {
  return SPECIES.find((s) => s.id === id)?.name ?? 'Cat';
}
