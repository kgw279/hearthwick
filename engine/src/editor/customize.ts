/**
 * The editor's window for customizing a placed piece, laid out like the bag: a grid of slots under tabs.
 *   Sells (a custom shop, stall or counter): a checkbox on every theme (fish, meat, furniture, decor...);
 *     tick several to make a general store. It always sells at least one.
 *   Look: the art it can take: a stall's awning colour, a shop's building; or, for a piece with
 *     variants, which one (a plot of any crop, a bush of any kind of berry).
 * Choosing changes the piece at once (one undo step each). Arrows / stick / mouse move, A / click
 * choose, LB / RB (Q / C) or a click on a tab switch tabs, B / Esc / a click outside close.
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
import { withFacing } from '../world/turn';
import { pieceKey, type Variant } from './palette';

const SLOT = 34;
const COLS = 8;
const PAD = 12;
const TAB_H = 16;
const W = PAD * 2 + COLS * (SLOT + 2) - 2;
const H = 250;
type Tab = 'Sells' | 'Look';

/** What a choice changes: the themes it sells, or the piece itself (its art, or the plant it is). */
export interface Customization { themes?: string[]; apply?: Partial<PlacedProp> }

/** A shop look's name: its art's name, plainly ("market_stall_blue_down": "blue"). */
function lookName(sprite: string): string {
  return withFacing(sprite, 'down').replace(/^market_stall_/, '').replace(/_down$/, '').replace(/_/g, ' ');
}

export class Customize {
  private readonly tabsShown: Tab[];
  private tab: Tab;
  private sel: Record<Tab, number> = { Sells: 0, Look: 0 };
  private readonly nav = new Nav();
  private tabs: Array<{ x: number; w: number; tab: Tab }> = [];
  private note = '';

  constructor(
    private readonly prop: PlacedProp,
    /** What it is ("crop plot", "market stall"). */
    private readonly title: string,
    private readonly content: Content,
    private readonly assets: Assets,
    /** Its variants (a piece of a family), or none (a shop piece's looks come from its kind). */
    private readonly variants: Variant[],
    private readonly apply: (change: Customization) => void,
    /** Draw a piece scaled into a slot. */
    private readonly thumb: (p: PlacedProp, x: number, y: number) => void,
  ) {
    this.tabsShown = this.shop ? (this.looks.length > 1 ? ['Sells', 'Look'] : ['Sells']) : ['Look'];
    this.tab = this.tabsShown[0];
    this.sel.Look = Math.max(0, this.looks.findIndex((l) => l.key === this.look));
  }

  private get shop(): boolean {
    return this.prop.behavior?.type === 'custom_shop';
  }

  /** Which look it has now (a stall's, whichever way it's turned, as its look facing down). */
  private get look(): string {
    return this.shop ? withFacing(String(this.prop.sprite), 'down') : pieceKey(this.prop);
  }

  private get selling(): string[] {
    return this.prop.behavior?.type === 'custom_shop' ? this.prop.behavior.themes : [];
  }

  private get themes(): string[] {
    return Object.keys(this.content.themes);
  }

  /** The looks it can have: a shop piece's art (by its kind), or the piece's variants. */
  private get looks(): Variant[] {
    if (!this.shop) return this.variants;
    return this.content.pieces[this.content.shopKind(String(this.prop.sprite))].looks.map((s) => ({ key: s, label: lookName(s), apply: { sprite: s } }));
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

  private switchTab(d: number): void {
    const n = this.tabsShown.length;
    this.tab = this.tabsShown[(this.tabsShown.indexOf(this.tab) + d + n) % n];
  }

  /** False once closed. */
  update(input: Input, dt: number): boolean {
    if (input.pressed('back') || input.pressed('menu')) return false;
    if (input.pressed('tab_prev')) this.switchTab(-1);
    if (input.pressed('tab_next')) this.switchTab(1);
    const d = this.nav.step(input, dt);
    if (d) {
      const i = this.sel[this.tab];
      const j = d.y ? i + d.y * COLS : i + d.x;
      if (j >= 0 && j < this.count) this.sel[this.tab] = j;
    }
    if (input.pressed('interact')) this.choose(this.sel[this.tab]);
    return true;
  }

  /** Look: take that art. Sells: tick or untick that theme (one is always kept). */
  private choose(i: number): void {
    this.sel[this.tab] = i;
    this.note = '';
    if (this.tab === 'Look') return this.apply({ apply: this.looks[i].apply });
    const t = this.themes[i];
    const now = this.selling;
    if (now.includes(t) && now.length === 1) {
      this.note = 'It has to sell something';
      return;
    }
    this.apply({ themes: now.includes(t) ? now.filter((x) => x !== t) : [...now, t].sort() });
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

  /** A checkbox in a slot's corner: ticked, or empty. */
  private checkbox(r: Renderer, x: number, y: number, on: boolean): void {
    r.rect(x, y, 9, 9, '#120e18', true);
    r.rect(x, y, 9, 9, on ? '#6abe30' : '#9badb7', false);
    if (on) {
      r.rect(x + 2, y + 4, 2, 2, '#6abe30', true);
      r.rect(x + 4, y + 5, 1, 2, '#6abe30', true);
      r.rect(x + 5, y + 2, 2, 4, '#6abe30', true);
    }
  }

  draw(r: Renderer): void {
    const { assets, content } = this;
    r.ctx.globalAlpha = 0.45;
    r.rect(0, 0, VIEW_W, VIEW_H - 46, '#120e18', true);
    r.ctx.globalAlpha = 1;
    r.nine('panel_dark', this.x, this.y, W, H);
    drawText(r, assets, `Customize: ${this.title}`, this.x + PAD, this.y + 9);
    // tabs
    this.tabs = [];
    let tx = this.x + PAD;
    for (const t of this.tabsShown) {
      const w = measure(t) + 12;
      this.tabs.push({ x: tx, w, tab: t });
      r.nine(t === this.tab ? 'tab_active' : 'tab_inactive', tx, this.y + 28, w, TAB_H);
      drawText(r, assets, t, tx + 6, this.y + 32);
      tx += w + 2;
    }
    const sells = this.tab === 'Sells';
    const n = this.count;
    for (let i = 0; i < n; i++) {
      const s = this.slotAt(i);
      drawSlot(r, s.x, s.y, i === this.sel[this.tab]);
      if (sells) {
        const t = this.themes[i];
        const first = content.themes[t].pool[0]?.item;
        if (first) drawItem(r, assets, content, first, s.x + 1, s.y + 1);
        this.checkbox(r, s.x + SLOT - 11, s.y + 2, this.selling.includes(t));
      } else {
        const l = this.looks[i];
        this.thumb({ ...this.prop, ...l.apply }, s.x, s.y);
        if (l.key === this.look) r.rect(s.x + SLOT - 7, s.y + 2, 5, 5, '#6abe30', true);
      }
    }
    // what's under the cursor: its name, and (a theme) what it sells; then what this one sells now
    const iy = this.slotAt(n - 1).y + SLOT + 10;
    const i = this.sel[this.tab];
    if (sells) {
      const t = content.themes[this.themes[i]];
      const on = this.selling.includes(this.themes[i]);
      drawText(r, assets, `${t.shop}${on ? '  (selling)' : ''}`, this.x + PAD, iy);
      r.ctx.globalAlpha = 0.7;
      wrap(t.pool.map((e) => content.itemName(e.item)).join(', '), W - PAD * 2).slice(0, 3)
        .forEach((l, k) => drawText(r, assets, l, this.x + PAD, iy + 13 + k * 11));
      r.ctx.globalAlpha = 1;
    } else {
      const l = this.looks[i];
      drawText(r, assets, `${l.label}${l.key === this.look ? '  (now)' : ''}`, this.x + PAD, iy);
    }
    const foot = this.note || (this.shop ? `Sells: ${this.selling.map((t) => content.themes[t].shop).join(', ')}` : '');
    if (foot) drawText(r, assets, wrap(foot, W - PAD * 2)[0], this.x + PAD, this.y + H - 30);
    r.ctx.globalAlpha = 0.6;
    const hint = sells ? 'Choose: tick' : 'Choose: set it';
    drawText(r, assets, `${hint}   ${this.tabsShown.length > 1 ? 'LB/RB (Q/C): tab   ' : ''}B/Esc: done`, this.x + PAD, this.y + H - 16);
    r.ctx.globalAlpha = 1;
  }
}
