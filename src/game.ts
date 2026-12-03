import { randomSeed } from './rng';
import { generate, tierIndex, TIERS, type Creature, type Tier } from './traits';
import type { SpeciesId } from './render';

export const LUCK_MAX = 40;
export const TIER_XP: Record<Tier, number> = { Common: 10, Uncommon: 20, Rare: 50, Epic: 120, Legendary: 400, Mythic: 1500 };

export interface SavedCreature { dna: string; species: SpeciesId; savedAt: number }

export interface GameState {
  rolls: number;
  xp: number;
  luck: number;
  tierCounts: Record<Tier, number>;
  bestDna: string | null;
  achievements: string[];
  collection: SavedCreature[];
  species: SpeciesId;
  speciesSeen: SpeciesId[];
}

const KEY = 'cat-meme-machine.v2';

export function freshState(): GameState {
  return {
    rolls: 0, xp: 0, luck: 0,
    tierCounts: Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>,
    bestDna: null, achievements: [], collection: [], species: 'cat', speciesSeen: ['cat'],
  };
}

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshState();
    return { ...freshState(), ...JSON.parse(raw) };
  } catch {
    return freshState();
  }
}

export function saveState(s: GameState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode etc. */ }
}

export function levelFor(xp: number) {
  const level = Math.floor(Math.sqrt(xp / 50)) + 1;
  const cur = 50 * (level - 1) ** 2, next = 50 * level ** 2;
  return { level, progress: (xp - cur) / (next - cur), toNext: next - xp };
}

/** How many candidate draws the luck meter grants (best one wins). */
export function luckDraws(luck: number): number {
  return 1 + Math.floor(luck / 10);
}

/** Roll a new creature, applying the pity/luck system. */
export function roll(state: GameState): Creature {
  let best: Creature;
  if (state.luck >= LUCK_MAX) {
    // guaranteed Epic or better
    do best = generate(randomSeed()); while (tierIndex(best.tier) < tierIndex('Epic'));
  } else {
    best = generate(randomSeed());
    for (let i = 1; i < luckDraws(state.luck); i++) {
      const c = generate(randomSeed());
      if (c.score > best.score) best = c;
    }
  }
  return best;
}

export interface RollResult { xpGained: number; levelUp: number | null; newAchievements: Achievement[]; newBest: boolean }

export function applyRoll(state: GameState, c: Creature): RollResult {
  const before = levelFor(state.xp).level;
  state.rolls++;
  state.tierCounts[c.tier]++;
  const xpGained = TIER_XP[c.tier];
  state.xp += xpGained;
  state.luck = tierIndex(c.tier) >= tierIndex('Epic') ? 0 : state.luck + 1;
  const prevBest = state.bestDna ? generate(parseInt(state.bestDna, 16)) : null;
  const newBest = !prevBest || c.score > prevBest.score;
  if (newBest) state.bestDna = c.dna;
  const after = levelFor(state.xp).level;
  return { xpGained, levelUp: after > before ? after : null, newAchievements: checkAchievements(state, c), newBest };
}

// ---------- achievements ----------

export interface Achievement { id: string; icon: string; name: string; desc: string; test: (s: GameState, c?: Creature) => boolean }

const atLeast = (t: Tier) => (_s: GameState, c?: Creature) => !!c && tierIndex(c.tier) >= tierIndex(t);

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', icon: '🎲', name: 'Hello, World', desc: 'Roll your first creature', test: (s) => s.rolls >= 1 },
  { id: 'r50', icon: '🔁', name: 'Regular', desc: 'Roll 50 times', test: (s) => s.rolls >= 50 },
  { id: 'r250', icon: '🌀', name: 'Can’t Stop', desc: 'Roll 250 times', test: (s) => s.rolls >= 250 },
  { id: 'rare', icon: '💎', name: 'Shiny', desc: 'Pull a Rare or better', test: atLeast('Rare') },
  { id: 'epic', icon: '🔮', name: 'Epic Win', desc: 'Pull an Epic or better', test: atLeast('Epic') },
  { id: 'legend', icon: '👑', name: 'Living Legend', desc: 'Pull a Legendary or better', test: atLeast('Legendary') },
  { id: 'mythic', icon: '🌌', name: 'Myth Made Real', desc: 'Pull a Mythic', test: atLeast('Mythic') },
  { id: 'dex', icon: '🌈', name: 'Full Spectrum', desc: 'Pull every tier at least once', test: (s) => TIERS.every((t) => s.tierCounts[t] > 0) },
  { id: 'save1', icon: '💾', name: 'Keeper', desc: 'Save a creature to your collection', test: (s) => s.collection.length >= 1 },
  { id: 'save10', icon: '🗄️', name: 'Hoarder', desc: 'Save 10 creatures', test: (s) => s.collection.length >= 10 },
  { id: 'shift', icon: '🔄', name: 'Shapeshifter', desc: 'Try all six species', test: (s) => s.speciesSeen.length >= 6 },
  { id: 'gold', icon: '🪙', name: 'Heart of Gold', desc: 'Pull a Solid Gold coat', test: (_s, c) => c?.traits.coat.id === 'gold' },
  { id: 'laser', icon: '🔴', name: 'Pew Pew', desc: 'Pull Laser Eyes', test: (_s, c) => c?.traits.eyes.id === 'laser' },
  { id: 'holo', icon: '🪩', name: 'Holo Foil', desc: 'Pull a Holographic background', test: (_s, c) => c?.traits.background.id === 'holo' },
  { id: 'pity', icon: '🍀', name: 'Persistence', desc: 'Fill the luck meter', test: (s) => s.luck >= LUCK_MAX },
];

export function checkAchievements(state: GameState, c?: Creature): Achievement[] {
  const fresh: Achievement[] = [];
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements.includes(a.id) && a.test(state, c)) {
      state.achievements.push(a.id);
      fresh.push(a);
    }
  }
  return fresh;
}
