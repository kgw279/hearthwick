/**
 * The inn's stores: every storage container in the inn's maps, rolled up into one place. The Kitchen
 * tab shows the kitchen's things across all of them (ingredients, prepped food, drinks, tableware), the
 * Inn tab the inn's supplies; a crate can hold both, and each thing shows under its own tab.
 *
 * Cooking draws from here (then the player's bag) and puts what it makes back here, into the first
 * container that takes it and has room: prepped food onto shelves, drinks into barrels and kegs. With
 * nowhere to put it, nothing is made. Plating at the serving counter takes a dish's components and a
 * clean plate (a mug for a drink; a bowl if there are no plates), and the dish waits at the plating
 * station, ready to serve (see state/service.ts). Pure state, no drawing.
 */
import { SECTION, type Content, type Course, type Recipe, type Store } from '../game/data';
import { containerOf, type ContainerSpec } from '../world/containers';
import type { Layout } from '../world/layout';
import type { Bag, Inventory, Stack } from './inventory';
import type { Storage } from './storage';
import { isSetting, READY_MAX, type ReadySlot } from './service';

/** The inn's maps: every map whose id starts with "inn". */
export const isInn = (layoutId: string) => layoutId.startsWith('inn');

export interface Box { id: string; spec: ContainerSpec; inv: Inventory }

/** What a container takes: things whose store it holds. */
export function accepts(spec: ContainerSpec | undefined, content: Content): (item: string) => boolean {
  return (item) => {
    const store = content.items[item]?.store;
    return !!spec && !!store && spec.holds.includes(store);
  };
}

export class InnStores {
  constructor(
    private readonly storage: Storage,
    private readonly layouts: Map<string, Layout>,
    private readonly content: Content,
  ) {}

  /** Every container in the inn, in map order. */
  boxes(): Box[] {
    const out: Box[] = [];
    for (const l of this.layouts.values()) {
      if (!isInn(l.id)) continue;
      for (const p of l.props) {
        const b = p.behavior;
        if (b?.type !== 'storage' || typeof p.sprite !== 'string') continue;
        const spec = containerOf(p.sprite);
        if (!spec) continue;
        out.push({ id: b.id, spec, inv: this.storage.get(b.id, b.slots, b.contents, accepts(spec, this.content)) });
      }
    }
    return out;
  }

  count(item: string): number {
    return this.boxes().reduce((n, b) => n + b.inv.count(item), 0);
  }

  /** Room for something, in the containers things are put away in (not beds or nightstands: those are by hand). */
  room(item: string): number {
    return this.boxes().filter((b) => !b.spec.byHand).reduce((n, b) => n + b.inv.room(item), 0);
  }

  /** Put up to n away, container by container; returns how many went in. */
  add(item: string, n: number): number {
    let left = n;
    for (const b of this.boxes()) if (left > 0 && !b.spec.byHand) left -= b.inv.add(item, left);
    return n - left;
  }

  /**
   * Room for something once these are taken out (as making it would take them): what's used up frees
   * its space for what's made.
   */
  roomAfter(taken: Stack[], item: string): number {
    const boxes = this.boxes().map((b) => ({ ...b, inv: b.inv.clone() }));
    for (const t of taken) InnStores.take(boxes, t.item, t.count);
    return boxes.filter((b) => !b.spec.byHand).reduce((n, b) => n + b.inv.room(item), 0);
  }

  /** Take n out (from the last containers first); false and no change if there aren't that many. */
  remove(item: string, n: number): boolean {
    return InnStores.take(this.boxes(), item, n);
  }

  /** Take n out of these containers, from the last first; false and no change if there aren't that many. */
  private static take(boxes: Box[], item: string, n: number): boolean {
    if (boxes.reduce((k, b) => k + b.inv.count(item), 0) < n) return false;
    let left = n;
    for (const b of [...boxes].reverse()) {
      const k = Math.min(left, b.inv.count(item));
      if (k) b.inv.remove(item, k);
      left -= k;
    }
    return true;
  }

  /** Everything held for one tab, each item once with its total, in name order. */
  contents(section: 'kitchen' | 'inn'): Stack[] {
    const totals = new Map<string, number>();
    for (const b of this.boxes()) {
      for (const s of b.inv.contents()) {
        const store = this.content.items[s.item]?.store;
        if (store && SECTION[store] === section) totals.set(s.item, (totals.get(s.item) ?? 0) + s.count);
      }
    }
    return [...totals].map(([item, count]) => ({ item, count }))
      .sort((a, b) => this.content.itemName(a.item).localeCompare(this.content.itemName(b.item)));
  }

  /** Slots used and held, by kind of container, for the containers holding a tab's things. */
  capacity(section: 'kitchen' | 'inn'): Array<{ group: string; used: number; slots: number }> {
    const out = new Map<string, { used: number; slots: number }>();
    for (const b of this.boxes()) {
      if (!b.spec.holds.some((s) => SECTION[s] === section)) continue;
      const g = out.get(b.spec.group) ?? { used: 0, slots: 0 };
      g.used += b.inv.slots.filter(Boolean).length;
      g.slots += b.inv.slots.length;
      out.set(b.spec.group, g);
    }
    return [...out].map(([group, g]) => ({ group, ...g }));
  }

  /** Where a store's things go, for messages ("No room on the shelves"). */
  static placeFor(store: Store | undefined): string {
    return ({ pantry: 'in the crates', shelf: 'on the shelves', cask: 'in the barrels', tableware: 'in the crates', supply: 'in the chests', bedding: 'in the wardrobes' } as Record<string, string>)[store ?? ''] ?? 'anywhere';
  }
}

/** Why something can't be made or plated right now, or null if it can. */
export type Blocker = string | null;

/**
 * The kitchen at work: what's to hand (the inn's stores and the bag), making things at a station, and
 * plating at the counter. Ingredients come out of the stores first, then the bag.
 */
export class Kitchen {
  constructor(
    readonly stores: InnStores,
    private readonly bag: Bag,
    private readonly content: Content,
  ) {}

  /** Whether something's a liquid or a drink: kept in barrels, and only used from there. */
  private liquid(item: string): boolean {
    return this.content.items[item]?.store === 'cask';
  }

  /** How many are to hand: in the inn's stores or the bag (liquids only count in their barrels). */
  have(item: string): number {
    return this.stores.count(item) + (this.liquid(item) ? 0 : this.bag.count(item));
  }

  /** Each input with how many are needed (an input listed twice is needed twice). */
  needs(inputs: string[]): Stack[] {
    const out: Stack[] = [];
    for (const i of inputs) {
      const hit = out.find((o) => o.item === i);
      if (hit) hit.count++;
      else out.push({ item: i, count: 1 });
    }
    return out;
  }

  private missing(inputs: string[]): Blocker {
    const short = this.needs(inputs).find((n) => this.have(n.item) < n.count);
    if (!short) return null;
    return `Need ${this.content.itemName(short.item)}${this.liquid(short.item) ? ' in a barrel' : ''}`;
  }

  /** What making something takes from the inn's stores (the rest comes from the bag). */
  private fromStores(inputs: string[]): Stack[] {
    return this.needs(inputs).map((n) => ({ item: n.item, count: Math.min(n.count, this.stores.count(n.item)) })).filter((n) => n.count > 0);
  }

  private use(inputs: string[]): void {
    const stores = this.fromStores(inputs);
    for (const n of this.needs(inputs)) {
      const fromStores = stores.find((s) => s.item === n.item)?.count ?? 0;
      if (fromStores) this.stores.remove(n.item, fromStores);
      if (n.count > fromStores) this.bag.remove(n.item, n.count - fromStores);
    }
  }

  canMake(r: Recipe): Blocker {
    const short = this.missing(r.inputs);
    if (short) return short;
    // what it uses up from the stores frees its space: what's made can go there
    if (!this.stores.roomAfter(this.fromStores(r.inputs), r.out)) return `No room ${InnStores.placeFor(this.content.item(r.out).store)}`;
    return null;
  }

  make(r: Recipe): Blocker {
    const why = this.canMake(r);
    if (why) return why;
    this.use(r.inputs);
    this.stores.add(r.out, 1);
    return null;
  }

  /** The clean piece a dish would go on: the best tier there is (plates, then bowls, for food; mugs for drink). */
  ware(dish: string): string | null {
    const kinds = this.content.dishes[dish]?.kind === 'drink' ? ['mug'] : ['plate', 'bowl'];
    for (const kind of kinds) {
      const pieces = Object.entries(this.content.items)
        .filter(([, it]) => it.tableware?.kind === kind && !it.washes_to && !it.dries_to)
        .sort((a, b) => b[1].tableware!.tier - a[1].tableware!.tier);
      const got = pieces.find(([id]) => this.have(id) > 0);
      if (got) return got[0];
    }
    return null;
  }

  /** The best clean cutlery to hand, if any. */
  cutlery(): string | null {
    const sets = Object.entries(this.content.items)
      .filter(([, it]) => it.tableware?.kind === 'cutlery' && !it.washes_to && !it.dries_to)
      .sort((a, b) => b[1].tableware!.tier - a[1].tableware!.tier);
    return sets.find(([id]) => this.have(id) > 0)?.[0] ?? null;
  }

  /**
   * What these exact things plate as: a snack served as it is, a known dish, or (any other foods
   * together) a plate of the player's own making. Nothing, if any of them isn't food.
   */
  plated(things: string[]): string | undefined {
    if (!things.length) return undefined;
    if (things.length === 1 && this.content.snacks.includes(things[0])) return things[0];
    const known = this.content.dishFor(things);
    if (known) return known;
    return things.every((t) => this.content.isFood(t)) ? this.content.mix(things) : undefined;
  }

  /** What goes into a dish (a snack is just itself). */
  private parts(dish: string): string[] {
    return this.content.dishes[dish]?.components ?? [dish];
  }

  /** Why a dish (or snack) can't be plated now into what's ready, or null if it can. */
  canPlate(dish: string, ready: ReadySlot[]): Blocker {
    const short = this.missing(this.parts(dish));
    if (short) return short;
    if (!this.ware(dish)) return this.content.dishes[dish]?.kind === 'drink' ? 'No clean mugs' : 'No clean plates';
    if (ready.length >= READY_MAX) return 'Your hands are full: serve or wash what you have first';
    return null;
  }

  /** Plate a dish (or snack): its components and a clean plate (or mug) are used up; it joins what's ready. */
  plate(dish: string, ready: ReadySlot[]): Blocker {
    const why = this.canPlate(dish, ready);
    if (why) return why;
    const ware = this.ware(dish)!;
    this.use([...this.parts(dish), ware]);
    ready.push({ dish, ware });
    return null;
  }

  /** Unplate something ready: its components and what it was on go back to the stores (or the bag). */
  unplate(ready: ReadySlot[], i: number): Blocker {
    const s = ready[i];
    if (!s) return null;
    if (isSetting(s)) return 'Dirty dishes: take them to the wash station';
    const need = this.needs([...this.parts(s.dish), s.ware]);
    if (need.some((n) => this.stores.room(n.item) + this.bag.room(n.item) < n.count)) return 'No room to put it back';
    for (const n of need) {
      const k = this.stores.add(n.item, n.count);
      if (k < n.count) this.bag.add(n.item, n.count - k);
    }
    ready.splice(i, 1);
    return null;
  }

  /** Take one of something from the stores (or the bag); false if there's none. */
  take(item: string): boolean {
    if (this.have(item) < 1) return false;
    this.use([item]);
    return true;
  }

  /** Put one of something away: in the stores if there's room, else the bag; false if neither has room. */
  put(item: string): boolean {
    return this.stores.add(item, 1) === 1 || this.bag.add(item, 1) === 1;
  }

  /** Take a clean set of cutlery to go with a dish (the best to hand), or null if there's none. */
  takeCutlery(): string | null {
    const set = this.cutlery();
    if (set) this.use([set]);
    return set;
  }

  /** Whether an item is to hand, or one step at a station from things to hand. */
  private soon(item: string): boolean {
    if (this.have(item) > 0) return true;
    return (this.content.items[item]?.made_by ?? []).some((m) => m.inputs.every((i) => this.have(i) > 0));
  }

  /**
   * What a guest could ask for in particular, by course: dishes whose components are all to hand or one
   * step away, and raw snacks to hand.
   */
  menu(bar: boolean): Record<Course, string[]> {
    const out: Record<Course, string[]> = { drink: [], snack: [], main: [], dessert: [] };
    for (const [id, d] of Object.entries(this.content.dishes)) {
      if (d.components.every((c) => this.soon(c))) out[d.course].push(id);
    }
    out.snack.push(...this.content.snacks.filter((s) => this.soon(s)));
    if (bar) out.main = [];
    return out;
  }
}
