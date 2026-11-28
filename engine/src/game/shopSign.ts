/**
 * A custom shop's sign: a small hanging board showing what it sells (a theme's first good; a general
 * store's themes take turns). Drawn over the piece's art, wherever its kind keeps its sign: a shop
 * hangs it from a bracket on its front (over the art's own sign), a stall stands it on its awning, a
 * counter holds it up above itself. Also the words the piece's prompt uses for what it sells.
 */
import type { Assets } from '../core/assets';
import type { Renderer } from '../core/renderer';
import type { Content, ShopKind } from './data';

const OUTLINE = '#45283c';
const BOARD = '#d9a066';
const LIT = '#eec39a';
const SHADE = '#8f563b';
const W = 16;
const H = 12;
/** How long each of a general store's themes shows on its sign (s). */
const TURN = 1.6;

/** What it sells, for its prompt: "fish", or "fish, meat & nuts" (the first few; "& more" past them). */
export function sellsText(themes: string[]): string {
  const names = themes.map((t) => t.replace(/_/g, ' '));
  if (names.length === 1) return names[0];
  const shown = names.slice(0, 3);
  return names.length > 3 ? `${shown.join(', ')} & more` : `${shown.slice(0, -1).join(', ')} & ${shown.at(-1)}`;
}

/** Draws the sign for a piece showing `frame` (top-left at x, y on screen). */
export function shopSign(content: Content, assets: Assets, themes: string[], kind: ShopKind, frame: string) {
  const icons = themes.map((t) => content.themes[t]?.pool[0]?.item).filter((i): i is string => !!i);
  const b = assets.bounds(frame);
  // where the board goes, from the art's top-left
  const at = kind === 'shop' ? { x: 45, y: 32 } : { x: Math.round(b.x + b.w / 2 - W / 2), y: b.y - (kind === 'stall' ? H - 1 : H + 1) };
  return (r: Renderer, x: number, y: number, time: number) => {
    // where the art is drawn (snapped as the renderer snaps it), so the sign moves with it exactly
    const sx = r.snap(x) + at.x;
    const sy = r.snap(y) + at.y;
    const c = r.ctx;
    if (kind === 'shop') r.rect(sx - 1, sy - 2, W + 3, 1, OUTLINE, true); // the bracket it hangs from
    else r.rect(sx + W / 2 - 1, sy + H, 2, 2, OUTLINE, true); // its post
    r.rect(sx, sy, W, H, OUTLINE, true);
    r.rect(sx + 1, sy + 1, W - 2, H - 2, BOARD, true);
    r.rect(sx + 1, sy + 1, W - 2, 1, LIT, true);
    r.rect(sx + 1, sy + H - 2, W - 2, 1, SHADE, true);
    if (!icons.length) return;
    const item = icons[Math.floor(time / TURN) % icons.length];
    const { sheet, frame: f } = content.item(item).sprite;
    const name = `${sheet}/${f}`;
    const img = assets.frame(name);
    const ib = assets.bounds(name);
    const k = Math.min(1, (W - 4) / ib.w, (H - 4) / ib.h);
    const w = Math.max(1, Math.round(ib.w * k));
    const h = Math.max(1, Math.round(ib.h * k));
    c.drawImage(img.img, img.x + ib.x, img.y + ib.y, ib.w, ib.h, sx + Math.round((W - w) / 2), sy + Math.round((H - h) / 2), w, h);
  };
}
