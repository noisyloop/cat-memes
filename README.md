# Cat Meme Machine

Roll procedurally generated pixel cats. Every roll is a one-of-one, and some are absurdly rare.

No APIs and no backend. Every creature is generated in your browser from a 32-bit seed (its **DNA**), so the same DNA always draws the same creature.

## Features

- **Generative pixel art**: 48×48 creatures built from 9 trait layers (background, coat, pattern, eyes, mouth, headwear, eyewear, neckwear, aura) with about 100 trait variants.
- **Rarity tiers**: Common → Uncommon → Rare → Epic → Legendary → Mythic. Every trait has a weight, and a creature's tier comes from the odds of rolling its exact combo (shown as "1 in 2.4M").
- **Not a cat person?** Turn any creature into a dog, fox, bunny, panda or frog. Its traits and rarity stay the same.
- **Gamified**: a slot-machine reveal, XP and levels, a luck (pity) meter that improves your odds and guarantees an Epic+ when full, pull stats, and 15 achievements.
- **Collection**: save favourites (stored in your browser's localStorage).
- **Export**
  - **PNG**: clean 960×960 art with no watermark.
  - **Rarity card**: a trading-card PNG with tier, odds and per-trait rarity, with a watermark.
- **Share**: 🔗 Link copies a URL like `#3fa9c201-dog` that shows that exact creature to anyone.

## Rarity targets

| Tier | Share of rolls |
| --- | --- |
| Common | ~45% |
| Uncommon | ~28% |
| Rare | ~15% |
| Epic | ~8.5% |
| Legendary | ~3% |
| Mythic | ~0.5% |

## Develop

```bash
npm install
npm run dev      # local dev server
npm test         # determinism, rarity distribution, renderer checks
npm run build    # static site in dist/
```

The build is fully static (relative paths), so `dist/` can be hosted anywhere: GitHub Pages, Netlify, or any file server.

## Code map

| File | What it does |
| --- | --- |
| `src/rng.ts` | Seeded PRNG and pixel hashing |
| `src/traits.ts` | Trait tables, weights, tiers, name generator |
| `src/render.ts` | Pure pixel-art renderer (seed + species → 48×48 colours) |
| `src/card.ts` | PNG export and rarity card |
| `src/game.ts` | Rolls, luck meter, XP, achievements, persistence |
| `src/main.ts` | UI wiring |
