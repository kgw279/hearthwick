/**
 * The editor's menu: a stack of pages of choices, plus a one-line text prompt (for naming maps).
 * Driven by actions (up/down, interact, back), so keyboard, mouse and controller all work: D-pad or
 * arrows move, A / E / Enter / click choose, B goes back a page, Esc closes the menu. A setting with
 * several options (snap, brush size) changes in place and the menu stays open: click it, scroll the
 * wheel over it, or left / right.
 */
import type { Input } from '../core/input';
import type { Renderer } from '../core/renderer';
import { VIEW_H, VIEW_W } from '../core/renderer';
import type { Assets } from '../core/assets';
import { drawText, measure } from '../ui/text';

export interface MenuItem {
  label: string;
  /** Run when chosen; return a page to open it on top, or nothing to close the whole menu. */
  run: () => MenuPage | void;
  disabled?: boolean;
  /** Short grey note after the label. */
  note?: string;
  /** A setting with several options: step to the next (1) or previous (-1); returns the option now set. */
  cycle?: (d: number) => string;
}
export interface MenuPage { title: string; items: MenuItem[] }

export interface Prompt {
  title: string;
  value: string;
  /** Allowed characters; anything else typed is ignored (space becomes _ for ids). */
  allowed: RegExp;
  /** Free text (a sign's words, a line someone says): kept as typed, spaces and capitals, up to 120 letters. */
  text?: boolean;
  done: (value: string) => void;
}

const ROW = 13;
/** The menu is as wide as its longest row needs (label, gap, note), between these. */
const MIN_W = 220;
const GAP = 14;
/** Room kept clear above it (the editor's top bar) and below it (the bottom bar). */
const TOP = 26;
const BOTTOM = 52;
/** The prompt box's width. */
const W = 260;

/** Text cut to fit `max` px, ending ".." if it was cut. */
function fit(t: string, max: number): string {
  if (measure(t) <= max) return t;
  let s = t;
  while (s.length && measure(s + '..') > max) s = s.slice(0, -1);
  return s + '..';
}

export class Menu {
  /** Open pages, the last on top: its chosen row, and how far its list is scrolled (a long one scrolls). */
  pages: Array<{ page: MenuPage; index: number; scroll: number }> = [];
  private prompt: Prompt | null = null;
  private rows: Array<{ y: number; i: number }> = [];
  private box = { x: 0, y: 0, w: 0, h: 0 };

  constructor() {
    // While a prompt is open, typed keys go to it and nowhere else (so "e" types an e, not "interact").
    window.addEventListener('keydown', (e) => {
      if (!this.prompt) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const p = this.prompt;
      if (e.key === 'Enter') return this.finishPrompt();
      if (e.key === 'Escape') {
        this.prompt = null;
        return;
      }
      if (e.key === 'Backspace') p.value = p.value.slice(0, -1);
      else if (e.key.length === 1) {
        const ch = p.text ? e.key : e.key === ' ' ? '_' : e.key.toLowerCase();
        if (p.allowed.test(ch) && p.value.length < (p.text ? 120 : 24)) p.value += ch;
      }
    }, { capture: true });
  }

  get open(): boolean {
    return this.pages.length > 0 || !!this.prompt;
  }

  show(page: MenuPage): void {
    this.pages = [{ page, index: firstEnabled(page), scroll: 0 }];
  }

  push(page: MenuPage): void {
    this.pages.push({ page, index: firstEnabled(page), scroll: 0 });
  }

  close(): void {
    this.pages = [];
    this.prompt = null;
  }

  ask(prompt: Prompt): void {
    this.prompt = prompt;
  }

  private finishPrompt(): void {
    const p = this.prompt!;
    this.prompt = null;
    if (!p.value) return;
    this.pages = []; // accepted: the menu that asked is done too (cancelling a prompt returns to it)
    p.done(p.value);
  }

  update(input: Input): void {
    if (this.prompt) {
      // controller: A accepts the suggested name, B cancels (keys are handled by the listener above)
      if (input.device === 'gamepad') {
        if (input.pressed('interact')) this.finishPrompt();
        else if (input.pressed('back')) this.prompt = null;
      }
      return;
    }
    const top = this.pages[this.pages.length - 1];
    if (!top) return;
    if (input.pressed('back')) {
      // Esc closes the menu; B (a controller) goes back a page
      if (input.device === 'gamepad') this.pages.pop();
      else this.close();
      return;
    }
    const n = top.page.items.length;
    const step = (d: number) => {
      for (let k = 1; k <= n; k++) {
        const i = (top.index + d * k + n * k) % n;
        if (!top.page.items[i].disabled) {
          top.index = i;
          return;
        }
      }
    };
    if (input.pressed('up')) step(-1);
    if (input.pressed('down')) step(1);
    if (input.pressed('interact')) this.choose(top.index);
    if (input.pressed('left')) this.cycle(top.index, -1);
    if (input.pressed('right')) this.cycle(top.index, 1);
  }

  /** Step a setting's option (the menu stays open); false if the item isn't a setting. */
  private cycle(i: number, d: number): boolean {
    const item = this.pages[this.pages.length - 1]?.page.items[i];
    if (!item?.cycle || item.disabled) return false;
    item.note = item.cycle(d);
    return true;
  }

  /** The mouse wheel over the menu: steps the setting under it, or scrolls a long list. True if the wheel was the menu's. */
  wheel(x: number, y: number, d: number): boolean {
    if (!this.open) return false;
    const row = this.rows.find((r) => y >= r.y && y < r.y + ROW && x >= this.box.x && x < this.box.x + this.box.w);
    if (row && this.cycle(row.i, d)) return true;
    const top = this.pages[this.pages.length - 1];
    if (top) top.scroll = Math.max(0, Math.min(top.page.items.length - this.visibleRows(), top.scroll + d));
    return true;
  }

  /** How many rows fit on screen at once. */
  private visibleRows(): number {
    return Math.max(3, Math.floor((VIEW_H - TOP - BOTTOM - 30) / ROW));
  }

  private choose(i: number): void {
    if (this.cycle(i, 1)) return;
    const top = this.pages[this.pages.length - 1];
    const item = top?.page.items[i];
    if (!item || item.disabled) return;
    const next = item.run();
    if (next) this.push(next);
    else if (!this.prompt) this.close();
  }

  /** Mouse: hover highlights, click chooses. Returns true if the point is on the menu. */
  pointer(x: number, y: number, click: boolean): boolean {
    if (!this.open) return false;
    const b = this.box;
    if (x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h) {
      if (click && !this.prompt) this.close();
      return true;
    }
    const top = this.pages[this.pages.length - 1];
    const row = this.rows.find((r) => y >= r.y && y < r.y + ROW);
    if (top && row && !top.page.items[row.i].disabled) {
      top.index = row.i;
      if (click) this.choose(row.i);
    } else if (click && this.prompt) this.finishPrompt();
    return true;
  }

  draw(r: Renderer, assets: Assets, input: Input, time: number): void {
    if (this.prompt) return this.drawPrompt(r, assets, input, time);
    const top = this.pages[this.pages.length - 1];
    if (!top) return;
    const { page, index } = top;
    const noteOf = (it: MenuItem) => (it.note ? (it.cycle ? `< ${it.note} >` : it.note) : ''); // a setting: its option, to step through
    // as wide as the longest row needs, within the screen; labels and notes cut to fit if it's narrow
    const need = Math.max(measure(page.title) + 20, ...page.items.map((it) => {
      const n = noteOf(it);
      return 20 + measure(`> ${it.label}`) + (n ? GAP + measure(n) : 0);
    }));
    const w = Math.min(VIEW_W - 16, Math.max(MIN_W, need));
    // a long list shows what fits and scrolls to keep the chosen row in view
    const vis = Math.min(page.items.length, this.visibleRows());
    top.scroll = Math.max(0, Math.min(top.scroll, page.items.length - vis));
    if (index < top.scroll) top.scroll = index;
    if (index >= top.scroll + vis) top.scroll = index - vis + 1;
    const h = 24 + vis * ROW + 6;
    const x = Math.round((VIEW_W - w) / 2);
    const y = Math.round(Math.max(TOP, (VIEW_H - BOTTOM - h) / 2));
    this.box = { x, y, w, h };
    r.nine('panel_dark', x, y, w, h);
    const more = page.items.length > vis;
    drawText(r, assets, fit(page.title, w - (more ? 70 : 20)), x + 10, y + 8);
    if (more) {
      const pos = `${top.scroll + 1}-${top.scroll + vis} of ${page.items.length}`;
      r.ctx.globalAlpha = 0.6;
      drawText(r, assets, pos, x + w - 10 - measure(pos), y + 8);
      r.ctx.globalAlpha = 1;
    }
    r.rect(x + 8, y + 19, w - 16, 1, '#5a4d6e', true);
    this.rows = [];
    const ctx = r.ctx;
    for (let i = top.scroll; i < top.scroll + vis; i++) {
      const it = page.items[i];
      const ry = y + 23 + (i - top.scroll) * ROW;
      this.rows.push({ y: ry, i });
      if (i === index) r.rect(x + 6, ry - 1, w - 12, ROW, '#3d3150', true);
      // the label first; the note gets what's left (and is cut short if it must be)
      const label = fit((i === index ? '> ' : '  ') + it.label, w - 20);
      const room = w - 20 - measure(label) - GAP;
      if (it.disabled) ctx.globalAlpha = 0.4;
      drawText(r, assets, label, x + 10, ry + 2);
      ctx.globalAlpha = 1;
      const n = noteOf(it);
      if (n && room > 16) {
        const note = fit(n, room);
        ctx.globalAlpha = it.cycle ? 0.9 : 0.6;
        drawText(r, assets, note, x + w - 10 - measure(note), ry + 2);
        ctx.globalAlpha = 1;
      }
    }
    // more above / below: a small arrow at the panel's edge
    if (more && top.scroll > 0) r.rect(x + w / 2 - 2, y + 21, 5, 1, '#9badb7', true);
    if (more && top.scroll + vis < page.items.length) r.rect(x + w / 2 - 2, y + h - 4, 5, 1, '#9badb7', true);
  }

  private drawPrompt(r: Renderer, assets: Assets, input: Input, time: number): void {
    const p = this.prompt!;
    const x = Math.round((VIEW_W - W) / 2);
    const y = 70;
    const h = 58;
    this.box = { x, y, w: W, h };
    r.nine('panel_dark', x, y, W, h);
    drawText(r, assets, fit(p.title, W - 20), x + 10, y + 8);
    r.rect(x + 10, y + 22, W - 20, 14, '#1b1520', true);
    const caret = Math.floor(time * 2) % 2 ? '_' : ' ';
    // a long line shows its end, where you're typing
    let shown = p.value;
    while (shown.length && measure(shown + '_') > W - 28) shown = shown.slice(1);
    drawText(r, assets, shown + caret, x + 14, y + 25);
    const hint = input.device === 'gamepad' ? 'A accept   B cancel' : 'Enter accept   Esc cancel';
    drawText(r, assets, hint, x + 10, y + 42);
  }
}

function firstEnabled(page: MenuPage): number {
  const i = page.items.findIndex((it) => !it.disabled);
  return i < 0 ? 0 : i;
}
