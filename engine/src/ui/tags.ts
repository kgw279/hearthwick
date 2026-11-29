/**
 * Tags at a glance: every course and trait has a small colour-coded icon (sheet "tags"), drawn the same
 * way wherever things are listed: the recipe book, guests' orders, item details.
 */
import type { Renderer } from '../core/renderer';
import type { Assets } from '../core/assets';
import type { Content, Course } from '../game/data';
import type { Want } from '../state/service';
import { drawItem, SLOT } from './items';
import { drawText, measure } from './text';

/** Every tag, in the order they're shown: the courses, how things are cooked, how they taste, what they're made of. */
export const TAGS = ['drink', 'snack', 'main', 'dessert', 'baked', 'fried', 'grilled', 'boiled', 'brewed',
  'meaty', 'fishy', 'sweet', 'savory', 'fresh', 'hearty', 'warm',
  'fruity', 'veggie', 'grainy', 'creamy', 'eggy', 'herby', 'nutty', 'earthy', 'spicy', 'salty', 'odd'] as const;
export type Tag = (typeof TAGS)[number];

export const TAG_NAMES: Record<Tag, string> = {
  drink: 'Drinks', snack: 'Snacks', main: 'Main dishes', dessert: 'Desserts', baked: 'Baked', fried: 'Fried',
  grilled: 'Grilled', boiled: 'Boiled', brewed: 'Brewed', meaty: 'Meaty', fishy: 'Fishy', sweet: 'Sweet',
  savory: 'Savory', fresh: 'Fresh', hearty: 'Hearty', warm: 'Warm',
  fruity: 'Fruity', veggie: 'Veggie', grainy: 'Grainy', creamy: 'Creamy', eggy: 'Eggy', herby: 'Herby', nutty: 'Nutty',
  earthy: 'Earthy', spicy: 'Spicy', salty: 'Salty', odd: 'Odd',
};

export const TAG_SIZE = 12;

/** A thing's tags: its course (if it's served), then its traits, in the usual order. */
export function tagsOf(content: Content, id: string): Tag[] {
  const all = new Set<string>([...(content.servable(id) ? [content.course(id)] : []), ...content.traits(id)]);
  return TAGS.filter((t) => all.has(t));
}

export function drawTag(r: Renderer, tag: string, x: number, y: number): void {
  r.sprite(`tag_${tag}`, x, y);
}

/** A row of tag icons from (x, y); returns the width used. */
export function drawTags(r: Renderer, tags: readonly string[], x: number, y: number): number {
  tags.forEach((t, i) => drawTag(r, t, x + i * (TAG_SIZE + 1), y));
  return tags.length * (TAG_SIZE + 1);
}

/**
 * What a guest asks for, in a course slot (the slot itself drawn already): the dish asked for, dimmed; or
 * the course's icon and the tag they want (two tags: both, and the course named); or the course alone,
 * for anything.
 */
export function drawWant(r: Renderer, assets: Assets, content: Content, c: Course, w: Want, x: number, y: number, labelY: number): void {
  if (w.dish) return drawItem(r, assets, content, w.dish, x, y, 1, true);
  if (w.tags.length === 1) {
    drawTag(r, c, x + 3, y + 3);
    drawTag(r, w.tags[0], x + SLOT - TAG_SIZE - 3, y + 3);
  } else if (w.tags.length > 1) {
    drawTag(r, w.tags[0], x + 3, y + 3);
    drawTag(r, w.tags[1], x + SLOT - TAG_SIZE - 3, y + 3);
  } else drawTag(r, c, x + Math.round((SLOT - TAG_SIZE) / 2), y + 3);
  r.ctx.globalAlpha = 0.75;
  const label = w.tags.length === 1 ? w.tags[0] : w.tags.length ? c : 'any';
  drawText(r, assets, label, x + Math.round((SLOT - measure(label)) / 2), labelY);
  r.ctx.globalAlpha = 1;
}

/** A guest's tastes as icons: what they like, then (after a red mark) what they can't abide. Returns the width. */
export function drawTastes(r: Renderer, likes: string[], dislikes: string[], x: number, y: number): number {
  let cx = x + drawTags(r, likes, x, y);
  if (dislikes.length) {
    cx += 3;
    r.rect(cx, y + TAG_SIZE / 2 - 1, 5, 2, '#d04648', true); // "not"
    cx += 7;
    cx += drawTags(r, dislikes, cx, y);
  }
  return cx - x;
}
