import { paintGrid, renderGrid, speciesName, type SpeciesId } from './render';
import { formatOdds, formatPercent, traitChance, TRAIT_LABELS, TRAIT_ORDER, type Creature, type Tier } from './traits';

export const TIER_COLORS: Record<Tier, string> = {
  Common: '#b8b0c4', Uncommon: '#7ee8c7', Rare: '#5cb8ff', Epic: '#c77dff', Legendary: '#ffd166', Mythic: '#ff6b5c',
};

export const BRAND = 'CAT MEME MACHINE';

/** Plain art, no watermark. */
export function artCanvas(c: Creature, species: SpeciesId, size = 960): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  paintGrid(ctx, renderGrid(c, species), 0, 0, size);
  return cv;
}

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load('32px "Press Start 2P"'),
      document.fonts.load('700 26px "Space Grotesk"'),
      document.fonts.load('400 26px "Space Grotesk"'),
    ]);
  } catch { /* fall back to system fonts */ }
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, font: (px: number) => string, start: number) {
  let px = start;
  ctx.font = font(px);
  while (ctx.measureText(text).width > maxW && px > 10) ctx.font = font(--px);
}

/** Trading-card style rarity card, with watermark. 900×1340. */
export async function rarityCard(c: Creature, species: SpeciesId): Promise<HTMLCanvasElement> {
  await fontsReady();
  const W = 900, H = 1340;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const tc = TIER_COLORS[c.tier];
  const pixel = (px: number) => `${px}px "Press Start 2P", monospace`;
  const sans = (px: number, w = 400) => `${w} ${px}px "Space Grotesk", system-ui, sans-serif`;

  // frame
  if (c.tier === 'Legendary' || c.tier === 'Mythic') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    ['#ff6b5c', '#ffd166', '#7ee8c7', '#5cb8ff', '#c77dff', '#ff6b5c'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
    ctx.fillStyle = g;
  } else ctx.fillStyle = tc;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1b1020';
  ctx.fillRect(20, 20, W - 40, H - 40);
  ctx.fillStyle = '#241623';
  ctx.fillRect(28, 28, W - 56, H - 56);

  // header
  ctx.fillStyle = '#fff8f0';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  fitText(ctx, c.name, 560, pixel, 30);
  ctx.fillText(c.name, 60, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = tc;
  ctx.font = pixel(22);
  ctx.fillText(c.serial, W - 60, 86);

  // art
  const ax = 60, ay = 130, as = W - 120;
  ctx.fillStyle = '#1b1020';
  ctx.fillRect(ax - 8, ay - 8, as + 16, as + 16);
  paintGrid(ctx, renderGrid(c, species), ax, ay, as);

  // tier banner
  const by = ay + as + 28;
  ctx.fillStyle = tc;
  ctx.fillRect(60, by, W - 120, 64);
  ctx.fillStyle = '#1b1020';
  ctx.textAlign = 'left';
  ctx.font = pixel(26);
  ctx.fillText(c.tier.toUpperCase(), 80, by + 34);
  ctx.textAlign = 'right';
  ctx.font = sans(28, 700);
  ctx.fillText(formatOdds(c.chance), W - 80, by + 34);

  // traits
  const ty = by + 96, colW = (W - 120) / 2, rowH = 40;
  ctx.textAlign = 'left';
  TRAIT_ORDER.forEach((k, i) => {
    const col = i < 5 ? 0 : 1, row = i < 5 ? i : i - 5;
    const x = 60 + col * colW, y = ty + row * rowH;
    const opt = c.traits[k];
    const lbl = TRAIT_LABELS[k].toUpperCase();
    ctx.fillStyle = '#9d8fa8';
    ctx.font = sans(20, 700);
    ctx.fillText(lbl, x, y);
    const lw = ctx.measureText(lbl + '  ').width;
    ctx.fillStyle = '#fff8f0';
    ctx.font = sans(22, 700);
    ctx.fillText(opt.name, x + lw, y);
    ctx.fillStyle = '#7ee8c7';
    ctx.font = sans(20);
    ctx.textAlign = 'right';
    ctx.fillText(formatPercent(traitChance(k, opt)), x + colW - 24, y);
    ctx.textAlign = 'left';
  });

  // footer
  ctx.fillStyle = '#9d8fa8';
  ctx.font = sans(18);
  ctx.textAlign = 'center';
  ctx.fillText(`${speciesName(species).toUpperCase()} · DNA ${c.dna} · RARITY SCORE ${c.score.toFixed(2)}`, W / 2, H - 78);
  ctx.fillStyle = tc;
  ctx.font = pixel(14);
  ctx.fillText(`${BRAND} · RARITY CARD`, W / 2, H - 50);

  // watermark (tiled, diagonal)
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-Math.PI / 6);
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = '#ffffff';
  ctx.font = pixel(26);
  ctx.textAlign = 'center';
  for (let y = -H; y < H; y += 150) {
    for (let x = -W; x < W; x += 560) ctx.fillText(BRAND, x + ((y / 150) % 2 ? 280 : 0), y);
  }
  ctx.restore();

  return cv;
}

export function downloadCanvas(cv: HTMLCanvasElement, filename: string) {
  cv.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

export function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
