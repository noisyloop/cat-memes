import { describe, expect, it } from 'vitest';
import { generate, seedFromDna, TIERS, type Tier } from '../src/traits';
import { renderGrid, SIZE, SPECIES } from '../src/render';
import { applyRoll, freshState, LUCK_MAX, roll } from '../src/game';

describe('generator', () => {
  it('is deterministic: same seed, same creature', () => {
    for (const seed of [0, 1, 42, 0xdeadbeef, 4294967295]) {
      const a = generate(seed), b = generate(seed);
      expect(a.name).toBe(b.name);
      expect(Object.values(a.traits).map((t) => t.id)).toEqual(Object.values(b.traits).map((t) => t.id));
      expect(renderGrid(a, 'cat')).toEqual(renderGrid(b, 'cat'));
    }
  });

  it('round-trips DNA', () => {
    const c = generate(123456789);
    expect(seedFromDna(c.dna)).toBe(123456789);
  });

  it('produces roughly the intended tier spread', () => {
    const counts = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>;
    const N = 100_000;
    for (let i = 0; i < N; i++) counts[generate((i * 2654435761) >>> 0).tier]++;
    expect(counts.Common / N).toBeGreaterThan(0.38);
    expect(counts.Common / N).toBeLessThan(0.52);
    expect(counts.Mythic / N).toBeGreaterThan(0.002);
    expect(counts.Mythic / N).toBeLessThan(0.01);
  });

  it('renders every species to a full 48×48 grid', () => {
    for (let i = 0; i < 300; i++) {
      const c = generate((i * 7919 + 17) >>> 0);
      for (const sp of SPECIES) {
        const g = renderGrid(c, sp.id);
        expect(g).toHaveLength(SIZE * SIZE);
        expect(g.every((p) => /^#[0-9a-f]{6}$/.test(p))).toBe(true);
      }
    }
  });
});

describe('game', () => {
  it('a full luck meter guarantees Epic or better and resets', () => {
    const s = freshState();
    s.luck = LUCK_MAX;
    const c = roll(s);
    expect(['Epic', 'Legendary', 'Mythic']).toContain(c.tier);
    applyRoll(s, c);
    expect(s.luck).toBe(0);
    expect(s.rolls).toBe(1);
  });
});
