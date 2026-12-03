import { mulberry32, pick, pickWeighted } from './rng';

export interface TraitOption {
  id: string;
  name: string;
  weight: number;
}

export interface CoatOption extends TraitOption {
  base: string;
  dark: string;
  light: string;
  /** colour used for panda patches etc. */
  patch: string;
}

const t = (id: string, name: string, weight: number): TraitOption => ({ id, name, weight });
const coat = (id: string, name: string, weight: number, base: string, dark: string, light: string, patch = '#1d1a22'): CoatOption =>
  ({ id, name, weight, base, dark, light, patch });

export const TRAITS = {
  background: [
    t('sky', 'Sky', 120), t('peach', 'Peach', 120), t('mint', 'Mint', 120), t('lilac', 'Lilac', 120),
    t('lemon', 'Lemon', 120), t('slate', 'Slate', 100), t('gradient', 'Gradient', 90), t('polka', 'Polka Dots', 70),
    t('stripes', 'Stripes', 60), t('checker', 'Checker', 40), t('sunburst', 'Sunburst', 25),
    t('starfield', 'Starfield', 15), t('vaporwave', 'Vaporwave', 10), t('holo', 'Holographic', 5),
  ],
  coat: [
    coat('orange', 'Orange', 150, '#f0a04b', '#c06a24', '#ffd9a8'),
    coat('grey', 'Grey', 150, '#9a96a6', '#66617a', '#d6d3df'),
    coat('black', 'Black', 130, '#3a3442', '#211c28', '#6d6578', '#f2efe9'),
    coat('white', 'White', 120, '#f6f2ec', '#cfc6bb', '#ffffff'),
    coat('cream', 'Cream', 110, '#ecd3a8', '#c4a172', '#fbeed6'),
    coat('brown', 'Brown', 100, '#8a5a3c', '#5e3a24', '#c49470'),
    coat('blue', 'Russian Blue', 80, '#7d8fb3', '#55627f', '#b9c6e0'),
    coat('pink', 'Bubblegum', 40, '#ff9ec7', '#e06a9c', '#ffd3e6'),
    coat('mint', 'Mint', 35, '#8fe3c0', '#4fb08a', '#d4f7e8'),
    coat('lavender', 'Lavender', 35, '#b79cf0', '#8566c4', '#e3d7fb'),
    coat('robot', 'Chrome Robot', 20, '#b8c2cc', '#6b7785', '#eef3f7', '#3a4652'),
    coat('zombie', 'Zombie', 18, '#8dbb6c', '#557a3f', '#c4e0a6', '#3e2b33'),
    coat('ghost', 'Ghost', 15, '#e4ecff', '#a9b6d9', '#ffffff', '#7a86a8'),
    coat('gold', 'Solid Gold', 8, '#f5c542', '#b8861b', '#fff1a8', '#7a5410'),
    coat('galaxy', 'Galaxy', 5, '#2a1f5c', '#140f33', '#6a4fc9', '#0a0820'),
  ] as CoatOption[],
  pattern: [
    t('solid', 'Solid', 300), t('tabby', 'Tabby', 220), t('tuxedo', 'Tuxedo', 150), t('spotted', 'Spotted', 120),
    t('points', 'Points', 90), t('calico', 'Calico', 70), t('gradient', 'Ombré', 40), t('split', 'Split Face', 10),
  ],
  eyes: [
    t('amber', 'Amber', 197), t('green', 'Green', 160), t('blue', 'Blue', 130), t('sleepy', 'Sleepy', 110),
    t('happy', 'Happy', 100), t('derp', 'Derp', 70), t('hetero', 'Heterochromia', 60), t('hearts', 'Heart Eyes', 50),
    t('starry', 'Starry', 40), t('xx', 'X_X', 35), t('diamond', 'Diamond', 25), t('laser', 'Laser Eyes', 15),
    t('galaxy', 'Galaxy Brain', 8),
  ],
  mouth: [
    t('w', ':3', 260), t('smile', 'Smile', 180), t('blep', 'Blep', 140), t('flat', 'Unimpressed', 100),
    t('fangs', 'Fangs', 80), t('shocked', 'Shocked', 70), t('grin', 'Grin', 60), t('frown', 'Frown', 50),
    t('gum', 'Bubblegum', 30), t('fish', 'Fish Snack', 20), t('pizza', 'Pizza Slice', 10),
  ],
  headwear: [
    t('none', 'None', 450), t('beanie', 'Beanie', 90), t('cap', 'Cap', 90), t('flower', 'Flower', 70),
    t('party', 'Party Hat', 60), t('headphones', 'Headphones', 55), t('tophat', 'Top Hat', 40),
    t('horns', 'Devil Horns', 35), t('propeller', 'Propeller Cap', 30), t('wizard', 'Wizard Hat', 25),
    t('crown', 'Crown', 15), t('halo', 'Halo', 10),
  ],
  eyewear: [
    t('none', 'None', 620), t('round', 'Round Glasses', 120), t('shades', 'Shades', 100), t('3d', '3D Glasses', 60),
    t('monocle', 'Monocle', 40), t('pixel', 'Pixel Shades', 35), t('visor', 'Cyber Visor', 25),
  ],
  neckwear: [
    t('none', 'None', 450), t('collar', 'Collar & Bell', 180), t('bowtie', 'Bow Tie', 120), t('bandana', 'Bandana', 100),
    t('scarf', 'Scarf', 70), t('pearls', 'Pearls', 40), t('chain', 'Gold Chain', 40),
  ],
  aura: [
    t('none', 'None', 900), t('sparkles', 'Sparkles', 50), t('fire', 'On Fire', 25), t('rainbow', 'Rainbow Glow', 15),
    t('glitch', 'Glitched', 6), t('celestial', 'Celestial', 4),
  ],
} satisfies Record<string, TraitOption[]>;

export type TraitKey = keyof typeof TRAITS;
export const TRAIT_ORDER: TraitKey[] = ['background', 'coat', 'pattern', 'eyes', 'mouth', 'headwear', 'eyewear', 'neckwear', 'aura'];
export const TRAIT_LABELS: Record<TraitKey, string> = {
  background: 'Background', coat: 'Coat', pattern: 'Pattern', eyes: 'Eyes', mouth: 'Mouth',
  headwear: 'Headwear', eyewear: 'Eyewear', neckwear: 'Neckwear', aura: 'Aura',
};

const TOTALS = Object.fromEntries(
  TRAIT_ORDER.map((k) => [k, (TRAITS[k] as TraitOption[]).reduce((s, o) => s + o.weight, 0)]),
) as Record<TraitKey, number>;

export function traitChance(key: TraitKey, option: TraitOption): number {
  return option.weight / TOTALS[key];
}

// ---------- tiers ----------

export const TIERS = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'] as const;
export type Tier = (typeof TIERS)[number];

/**
 * Rarity score = -log10(chance of rolling this exact trait combo).
 * Thresholds were tuned by simulating 1M rolls so that roughly:
 * Common 45% · Uncommon 28% · Rare 15% · Epic 8.5% · Legendary 3% · Mythic 0.5%
 */
export const TIER_THRESHOLDS: Record<Tier, number> = {
  Common: 0,
  Uncommon: 6.83,
  Rare: 7.65,
  Epic: 8.34,
  Legendary: 9.18,
  Mythic: 10.28,
};

export function tierForScore(score: number): Tier {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (score >= TIER_THRESHOLDS[TIERS[i]]) return TIERS[i];
  }
  return 'Common';
}

export function tierIndex(t: Tier): number {
  return TIERS.indexOf(t);
}

// ---------- creature ----------

export type Traits = { coat: CoatOption } & Record<Exclude<TraitKey, 'coat'>, TraitOption>;

export interface Creature {
  seed: number;
  dna: string;
  serial: string;
  name: string;
  traits: Traits;
  /** probability of this exact combo */
  chance: number;
  score: number;
  tier: Tier;
}

const TITLES = ['Sir', 'Lady', 'Captain', 'Professor', 'Lil', 'Big', 'Duke', 'Agent', 'Chef', 'Doctor', 'Baron', 'DJ', 'Count', 'Señor'];
const NAMES = [
  'Mittens', 'Biscuit', 'Pickles', 'Noodle', 'Waffles', 'Pudding', 'Mochi', 'Tofu', 'Nugget', 'Bean', 'Muffin', 'Socks',
  'Pretzel', 'Gizmo', 'Bubbles', 'Ziggy', 'Pixel', 'Taco', 'Sprout', 'Dumpling', 'Mango', 'Pepper', 'Crumpet', 'Toast',
  'Jellybean', 'Marmalade', 'Wobble', 'Snickers', 'Turbo', 'Sushi', 'Churro', 'Kiwi', 'Bagel', 'Fig', 'Meatball', 'Zorp',
];
const SUFFIXES = ['', '', '', '', ' II', ' III', ' Jr.', ' the Great', ' the Bold', ' of the Void', ' Supreme', ' XIV'];

export function generate(seed: number): Creature {
  seed = seed >>> 0;
  const rng = mulberry32(seed);
  const traits = {} as Record<TraitKey, TraitOption>;
  let chance = 1;
  for (const key of TRAIT_ORDER) {
    const opt = pickWeighted(rng, TRAITS[key] as TraitOption[]);
    traits[key] = opt;
    chance *= traitChance(key, opt);
  }
  const score = -Math.log10(chance);
  const nameRng = mulberry32(seed ^ 0x9e3779b9);
  const title = nameRng() < 0.55 ? pick(nameRng, TITLES) + ' ' : '';
  const name = title + pick(nameRng, NAMES) + pick(nameRng, SUFFIXES);

  return {
    seed,
    dna: seed.toString(16).padStart(8, '0'),
    serial: '#' + String(seed % 100000).padStart(5, '0'),
    name,
    traits: traits as Traits,
    chance,
    score,
    tier: tierForScore(score),
  };
}

export function seedFromDna(dna: string): number | null {
  if (!/^[0-9a-f]{1,8}$/i.test(dna)) return null;
  return parseInt(dna, 16) >>> 0;
}

export function formatOdds(chance: number): string {
  const n = 1 / chance;
  if (n < 1000) return `1 in ${Math.round(n).toLocaleString('en-US')}`;
  const units: [number, string][] = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (const [v, u] of units) {
    if (n >= v) return `1 in ${(n / v).toFixed(n / v < 10 ? 1 : 0)}${u}`;
  }
  return `1 in ${Math.round(n)}`;
}

export function formatPercent(p: number): string {
  const pct = p * 100;
  if (pct >= 10) return pct.toFixed(0) + '%';
  if (pct >= 1) return pct.toFixed(1) + '%';
  return pct.toFixed(2) + '%';
}
