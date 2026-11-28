/**
 * The editor's window for a custom shop or stall, laid out like the bag: two tabs, Sells (its theme:
 * fish, meat, furniture, decor...) and Look (a stall's awning colour, or a shop's building), each a grid of
 * slots. Choosing one changes the piece at once (it's one undo step each). Arrows / stick / mouse move,
 * A / click choose, LB / RB (Q / C) or a click on a tab switch tabs, B / Esc / a click outside close.
 */
import type { Assets } from '../core/assets';
import type { Input } from '../core/input';
import type { Renderer } from '../core/renderer';
import { VIEW_H, VIEW_W } from '../core/renderer';
import type { Content } from '../game/data';
import { drawItem, drawSlot } from '../ui/items';
import { Nav } from '../ui/screen';
import { drawText, measure, wrap } from '../ui/text';
import type { PlacedProp } from '../world/layout';

const SLOT = 34;
const COLS = 8;
const PAD = 12;
const TAB_H = 16;
const W = PAD * 2 + COLS * (SLOT + 2) - 2;
const H = 250;
type Tab = 'Sells' | 'Look';
const TABS: Tab[] = ['Sells', 'Look'];

/** What a choice changes: the theme it sells, or its art. */
export interface StyleChange { theme?: string; sprite?: string }

export class ShopStyle {
  private tab: Tab = 'Sells';
  private sel: Record<Tab, number> = { Sells: 0, Look: 0 };
  private readonly nav = new Nav();
  private tabs: Array<{ x: number; w: number; tab: Tab }> = [];

  constructor(
    private readonly prop: PlacedProp,
    private readonly content: Content,
    private readonly assets: Assets,
    private readonly apply: (change: StyleChange) => void,
    /** Draw a piece of art scaled into a slot. */
    private readonly thumb: (sprite: string, x: number, y: number) => void,
  ) {
    this.sel.Sells = Math.max(0, this.themes.indexOf(this.theme));
    this.sel.Look = Math.max(0, this.looks.indexOf(String(prop.sprite)));
  }

  private get theme(): string {
    return this.prop.behavior?.type === 'custom_shop' ? this.prop.behavior.theme : '';
  }

  private get stall(): boolean {
    return String(this.prop.sprite).startsWith('market_stall');
  }

  private get themes(): string[] {
    return Object.keys(this.content.themes);
  }

  /** The looks it can have: stalls in other colours, or other buildings. */
  private get looks(): string[] {
    return this.content.looks[this.stall ? 'stall' : 'shop'];
  }

  private get count(): number {
    return this.tab === 'Sells' ? this.themes.length : this.looks.length;
  }

  private get x(): number {
    return Math.round((VIEW_W - W) / 2);
  }

  private get y(): number {
    return Math.round((VIEW_H - 46 - H) / 2);
  }

  private slotAt(i: number): { x: number; y: number } {
    return { x: this.x + PAD + (i % COLS) * (SLOT + 2), y: this.y + 30 + TAB_H + 6 + Math.floor(i / COLS) * (SLOT + 2) };
  }

  /** False once closed. */
  update(input: Input, dt: number): boolean {
    if (input.pressed('back') || input.pressed('menu')) return false;
    if (input.pressed('tab_prev') || input.pressed('tab_next')) this.tab = this.tab === 'Sells' ? 'Look' : 'Sells';
    const d = this.nav.step(input, dt);
    if (d) {
      const i = this.sel[this.tab];
      const j = d.y ? i + d.y * COLS : i + d.x;
      if (j >= 0 && j < this.count) this.sel[this.tab] = j;
    }
    if (input.pressed('interact')) this.choose(this.sel[this.tab]);
    return true;
  }

  private choose(i: number): void {
    this.sel[this.tab] = i;
    if (this.tab === 'Sells') this.apply({ theme: this.themes[i] });
    else this.apply({ sprite: this.looks[i] });
  }

  /** The mouse: hover picks, a click chooses; a click outside closes (false). */
  pointer(px: number, py: number, button: number | null): boolean {
    if (px < this.x || py < this.y || px >= this.x + W || py >= this.y + H) return button === null;
    const t = this.tabs.find((t) => px >= t.x && px < t.x + t.w && py >= this.y + 28 && py < this.y + 28 + TAB_H);
    if (t && button === 0) this.tab = t.tab;
    for (let i = 0; i < this.count; i++) {
      const s = this.slotAt(i);
      if (px < s.x || py < s.y || px >= s.x + SLOT || py >= s.y + SLOT) continue;
      this.sel[this.tab] = i;
      if (button === 0) this.choose(i);
    }
    return true;
  }

  draw(r: Renderer): void {
    const { assets, content } = this;
    r.ctx.globalAlpha = 0.45;
    r.rect(0, 0, VIEW_W, VIEW_H - 46, '#120e18', true);
    r.ctx.globalAlpha = 1;
    r.nine('panel_dark', this.x, this.y, W, H);
    const kind = this.stall ? 'Stall' : 'Shop';
    drawText(r, assets, `${kind}: what it sells and how it looks`, this.x + PAD, this.y + 9);
    // tabs
    this.tabs = [];
    let tx = this.x + PAD;
    for (const t of TABS) {
      const w = measure(t) + 12;
      this.tabs.push({ x: tx, w, tab: t });
      r.nine(t === this.tab ? 'tab_active' : 'tab_inactive', tx, this.y + 28, w, TAB_H);
      drawText(r, assets, t, tx + 6, this.y + 32);
      tx += w + 2;
    }
    // the grid: each theme by its first good; each look by its art. What it is now is marked.
    const items = this.tab === 'Sells' ? this.themes : this.looks;
    const now = this.tab === 'Sells' ? this.theme : String(this.prop.sprite);
    items.forEach((it, i) => {
      const s = this.slotAt(i);
      drawSlot(r, s.x, s.y, i === this.sel[this.tab]);
      if (this.tab === 'Sells') {
        const first = content.themes[it].pool[0]?.item;
        if (first) drawItem(r, assets, content, first, s.x + 1, s.y + 1);
      } else this.thumb(it, s.x, s.y);
      if (it === now) r.rect(s.x + SLOT - 7, s.y + 2, 5, 5, '#6abe30', true);
    });
    // what's chosen: its name, and what it sells
    const iy = this.slotAt(items.length - 1).y + SLOT + 10;
    const sel = items[this.sel[this.tab]];
    if (this.tab === 'Sells') {
      const t = content.themes[sel];
      drawText(r, assets, `${this.stall ? t.stall : t.shop}${sel === now ? '  (selling now)' : ''}`, this.x + PAD, iy);
      r.ctx.globalAlpha = 0.7;
      wrap(t.pool.map((e) => content.itemName(e.item)).join(', '), W - PAD * 2).slice(0, 4)
        .forEach((l, k) => drawText(r, assets, l, this.x + PAD, iy + 13 + k * 11));
      r.ctx.globalAlpha = 1;
    } else {
      drawText(r, assets, `${sel.replace(/^market_stall_?/, '').replace(/_/g, ' ') || 'red'}${sel === now ? '  (now)' : ''}`, this.x + PAD, iy);
    }
    r.ctx.globalAlpha = 0.6;
    drawText(r, assets, 'Choose: set it   LB / RB (Q / C): tab   B / Esc: done', this.x + PAD, this.y + H - 16);
    r.ctx.globalAlpha = 1;
  }
}
