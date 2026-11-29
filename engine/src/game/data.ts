/** Typed views of the parts of gamedata.json the engine uses. gamedata.json stays the single source of truth. */
import type { GameData } from '../core/assets';
import type { PlacedProp } from '../world/layout';
import { withFacing } from '../world/turn';

/** Where an item is kept in the inn (see world/containers.ts); dishes are kept on the serving counter. */
export type Store = 'pantry' | 'shelf' | 'cask' | 'tableware' | 'supply' | 'bedding' | 'furniture';
/** Which inventory tab a store's things show under. */
export const SECTION: Record<Store, 'kitchen' | 'inn'> = {
  pantry: 'kitchen', shelf: 'kitchen', cask: 'kitchen', tableware: 'kitchen', supply: 'inn', bedding: 'inn', furniture: 'inn',
};

export interface ItemData {
  name: string;
  kind: string;
  store?: Store;
  /** Tableware: what piece it is. */
  tableware?: { kind: 'plate' | 'bowl' | 'mug' | 'cutlery'; material: string; tier: number };
  /** Where it can be had: foraged at a spot, bought at a shop... */
  sources?: Array<{ type: string; shop?: string; spot?: string }>;
  /** How heavy it is to carry. */
  weight?: number;
  /** Snacks served as they are: their course, traits and complexity (like a dish's). */
  course?: Course;
  traits?: string[];
  complexity?: number;
  /** Prepared items: how they're made (a station and its inputs; an input listed twice is needed twice). */
  made_by?: Array<{ station: string; inputs: string[] }>;
  tags: string[];
  value: number;
  shelf_life_days?: number;
  sprite: { sheet: string; frame: string };
  /** Tableware: the wet piece a dirty one washes to. */
  washes_to?: string;
  /** Tableware: the clean piece a wet one dries to. */
  dries_to?: string;
  /** Tableware and bedding: what a clean piece becomes once used. */
  dirty?: string;
  /** Furniture: the piece it becomes once set down in the inn (its art, and how it's placed). */
  prop?: { sprite: string; layer?: 'floor' | 'wall'; depth?: number; collider?: string; fps?: number; behavior?: { type: 'hearth' } };
}
export interface StationData { name: string; verb: string; method: string; sprite: { sheet: string; frame: string } }
export interface DishData {
  name: string; components: string[]; kind: 'food' | 'drink'; value: number; tags: string[];
  /** How interesting it is (the prep behind it), its course, and what a guest might ask for it by. */
  complexity: number; reputation: number; course: Course; traits: string[];
}
export interface FolkData { name: string; likes: string[]; hates: string | null; /** what they quietly crave, by weight */ cravings: Record<string, number> }
/**
 * The courses a guest orders: a drink, a snack (something small served as it is, or a dish of one thing),
 * a main dish, a dessert (gamedata decides which each dish is).
 */
export type Course = 'drink' | 'snack' | 'main' | 'dessert';
export const COURSES: Course[] = ['drink', 'snack', 'main', 'dessert'];
export const COURSE_NAMES: Record<Course, string> = { drink: 'drink', snack: 'snack', main: 'main dish', dessert: 'dessert' };

/** One way to make something: what goes in, what comes out. */
export interface Recipe { out: string; inputs: string[] }

export interface StockEntry { item: string; price: number; daily_qty: number }
/**
 * A shop: a themed pool of what it might have out (`shelf` of them at a time), what it always has, and
 * what it buys back. The market is a stall, not a building.
 */
export interface ShopData {
  name: string; building: string | null; buys: string[];
  market: boolean; pool: StockEntry[]; always: StockEntry[]; shelf: number;
  /** Open from the first hour to the second (a 24-hour clock). */
  hours: [number, number];
}

/**
 * A theme for the custom shops and stalls a map places (fish, meat, grains...): what it's called as a stall
 * and as a shop, its goods, how many are out at a time, its hours.
 */
export interface ShopTheme { stall: string; shop: string; pool: StockEntry[]; shelf: number; hours: [number, number] }
/** The custom shop pieces placed in maps: a market stall, a shop (a building), a shop counter. */
export type ShopKind = 'stall' | 'shop' | 'counter';
/** One: its name, the art it can take, and how it's placed (its collider; a building's door area). */
export interface ShopPiece { name: string; looks: string[]; prop: Partial<PlacedProp> }
/** Plates of the player's own making: "mix:" and what's on them (see Content.mix). */
const MIX = 'mix:';

/** A mix's name, from what's on it (the main part first): "Trout with honey", "Ale mixed with milk", "Trout with cress & honey". */
function mixName(names: string[], drink: boolean): string {
  if (names.length === 1) return names[0];
  const [first, ...rest] = names;
  const others = rest.map((n) => n.toLowerCase());
  const list = others.length === 1 ? others[0] : `${others.slice(0, -1).join(', ')} & ${others.at(-1)}`;
  return `${first} ${drink ? 'mixed with' : 'with'} ${list}`;
}

/**
 * How much a custom shop has out. A stall has a handful of its theme's goods at a time (the theme's
 * shelf; a general stall up to STALL_SHELF); a shop (a building or a counter) has far more: as many of
 * its goods as SHOP_SHELF allows (so most or all of them), SHOP_STOCK times as many of each.
 */
const STALL_SHELF = 8;
const SHOP_SHELF = 24;
const SHOP_STOCK = 2;

/**
 * A comfort a guest staying the night may ask for in their room: a piece of furniture there (by art
 * name), or something kept in the bed or anywhere in the room (used up, if `uses`).
 */
export interface ComfortData {
  want: string; level: number;
  props?: string[];
  item?: string; count?: number; in?: 'bed' | 'room'; uses?: boolean;
}
export interface RoomsData {
  comforts: Record<string, ComfortData>;
  /** What every room needs before it can be given: a bed made up with clean linens and a pillow. */
  bed: { prop: string; linens: string; pillow: string };
  price: { base: number; per_comfort: number };
  /** How many comforts a guest asks for, by renown level (fewest, most); past the list, the last. */
  asks: Array<[number, number]>;
}
export interface ForageNodeData { yields: string; spot: string | null; states: { ready: string; harvested: string } }
export interface Economy { starting_coins: number; bag_slots: number; stack_size: number; bag_weight: number; sell_ratio: number }

export class Content {
  /** Ingredients and prepared items, plus dishes (a bag can hold either). */
  readonly items: Record<string, ItemData>;
  readonly shops: Record<string, ShopData>;
  /** Themes for custom shops and stalls, and the pieces that sell them. */
  readonly themes: Record<string, ShopTheme>;
  readonly pieces: Record<ShopKind, ShopPiece>;
  readonly forageNodes: Record<string, ForageNodeData>;
  /** Forage spots' names, by id ("Sunny Meadow"). */
  readonly spotNames: Record<string, string>;
  readonly economy: Economy;
  readonly stations: Record<string, StationData>;
  /** Dishes as served (food or drink) and what goes on the plate. */
  readonly dishes: Record<string, DishData>;
  readonly folk: Record<string, FolkData>;
  /** What the bar serves: raw snacks, and dishes of at most this many components. */
  readonly bar: { snacks: string[]; max_components: number };
  /** Things served just as they are (plated on their own): raw snacks and small prepped things. */
  readonly snacks: string[];
  /** Guest rooms: what they need, and what a guest staying might ask for. */
  readonly rooms: RoomsData;
  private readonly recipes = new Map<string, Recipe[]>();
  /** Each dish by its components (sorted, joined): there are a great many. */
  private readonly byComponents = new Map<string, string>();

  constructor(data: GameData) {
    const dishes = data.dishes as Record<string, Omit<ItemData, 'kind'>>;
    this.items = {
      ...(data.items as Record<string, ItemData>),
      ...Object.fromEntries(Object.entries(dishes).map(([id, d]) => [id, { ...d, kind: 'dish' }])),
    };
    this.shops = data.shops as Record<string, ShopData>;
    this.themes = data.shop_themes as Record<string, ShopTheme>;
    this.pieces = data.shop_pieces as Record<ShopKind, ShopPiece>;
    this.forageNodes = data.forage_nodes as Record<string, ForageNodeData>;
    this.spotNames = Object.fromEntries(Object.entries(data.forage_spots as Record<string, { name: string }>).map(([k, v]) => [k, v.name]));
    this.economy = data.economy as Economy;
    this.stations = data.stations as Record<string, StationData>;
    this.dishes = dishes as unknown as Record<string, DishData>;
    this.folk = data.folk as Record<string, FolkData>;
    this.bar = data.bar as { snacks: string[]; max_components: number };
    this.snacks = data.snacks as string[];
    this.rooms = data.rooms as RoomsData;
    for (const [id, d] of Object.entries(this.dishes)) this.byComponents.set([...d.components].sort().join('+'), id);
    for (const [id, it] of Object.entries(this.items)) {
      for (const m of it.made_by ?? []) {
        const list = this.recipes.get(m.station) ?? [];
        list.push({ out: id, inputs: m.inputs });
        this.recipes.set(m.station, list);
      }
    }
  }

  /** Everything a station makes, by name. */
  recipesAt(station: string): Recipe[] {
    return [...(this.recipes.get(station) ?? [])].sort((a, b) => this.itemName(a.out).localeCompare(this.itemName(b.out)));
  }

  /** What a station makes from exactly these inputs (in any order), if anything. */
  recipeFor(station: string, inputs: string[]): Recipe | undefined {
    const key = [...inputs].sort().join('+');
    return this.recipes.get(station)?.find((r) => [...r.inputs].sort().join('+') === key);
  }

  /** Whether something served is a plate of the player's own making (see mix). */
  isMix(id: string): boolean {
    return id.startsWith(MIX);
  }

  /**
   * A plate (or mug) of the player's own making: any foods together that aren't a known dish. It's a dish
   * like any other once made (made up on the spot, the first time): named for what's on it, with the tags
   * of everything on it, one picture for all of them (mixed_plate; mixed_mug for drinks alone), its
   * course by its tags (as gamedata decides a known dish's), worth what went into it. Returns its id.
   */
  mix(components: string[]): string {
    const parts = [...components].sort();
    const id = `${MIX}${parts.join('+')}`;
    if (this.dishes[id]) return id;
    const its = parts.map((p) => this.item(p));
    const union = (f: (it: ItemData) => string[] | undefined) => [...new Set(its.flatMap((it) => f(it) ?? []))].sort();
    const tags = union((it) => it.tags);
    const traits = union((it) => it.traits);
    const kind = its.every((it) => it.store === 'cask') ? 'drink' : 'food';
    const complexity = its.reduce((n, it) => n + (it.complexity ?? (it.kind === 'prepared' ? 1 : 0)), 0) + parts.length - 1;
    const course: Course = kind === 'drink' ? 'drink'
      : traits.includes('sweet') && !traits.some((t) => ['meaty', 'fishy', 'savory', 'fresh'].includes(t)) ? 'dessert'
      : parts.length === 1 ? 'snack' : 'main';
    const value = Math.max(1, its.reduce((n, it) => n + it.value, 0));
    // named with the most worth first (the main part: "Trout with honey", not "Honey with trout")
    const byWorth = [...its].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
    const name = mixName(byWorth.map((it) => it.name), kind === 'drink');
    const d: DishData = { name, components: parts, kind, value, tags, complexity, reputation: Math.max(0, complexity - 1), course, traits };
    this.dishes[id] = d;
    this.items[id] = { ...d, kind: 'dish', sprite: { sheet: 'food', frame: kind === 'drink' ? 'mixed_mug' : 'mixed_plate' } } as unknown as ItemData;
    return id;
  }

  /** Every tag a food can have (how it tastes, how it was cooked, what it's made of). */
  foodTags(): string[] {
    return (this.allTags ??= [...new Set(Object.values(this.items).filter((it) => it.kind === 'raw' || it.kind === 'prepared').flatMap((it) => it.traits ?? []))].sort());
  }

  private allTags?: string[];

  /** Whether something can go on a plate the player makes up: any food (raw or prepped). */
  isFood(id: string): boolean {
    const k = this.items[id]?.kind;
    return k === 'raw' || k === 'prepared';
  }

  /** The dish made from exactly these components (in any order), if any. */
  dishFor(components: string[]): string | undefined {
    return this.byComponents.get([...components].sort().join('+'));
  }

  /** Everything that goes into some dish. */
  dishComponents(): Set<string> {
    return new Set(Object.values(this.dishes).flatMap((d) => d.components));
  }

  /** The most components any dish has. */
  mostComponents(): number {
    return Math.max(1, ...Object.values(this.dishes).map((d) => d.components.length));
  }

  /** Everything that goes into something at a station. */
  ingredientsAt(station: string): Set<string> {
    return new Set((this.recipes.get(station) ?? []).flatMap((r) => r.inputs));
  }

  /** The most things that go into any one recipe at a station. */
  mostInputsAt(station: string): number {
    return Math.max(1, ...(this.recipes.get(station) ?? []).map((r) => r.inputs.length));
  }

  /** The station a piece of art is (its frame, or its animation's), if it's one ('plate' is the plating station). */
  stationOfArt(art: string): string | undefined {
    const frame = art.replace(/^anim:/, '').replace(/_f\d+$/, '');
    return Object.keys(this.stations).find((k) => this.stations[k].sprite.frame === frame);
  }

  /**
   * Whether something served will do for a course, by what it is and its tags: a drink is a drink; any
   * food will do for a snack; something sweet, for a dessert; for a main, something hearty, meaty or
   * fishy, or a plate of more than one thing. (Its own course always will.)
   */
  suits(id: string, course: Course): boolean {
    if (this.course(id) === course) return true;
    const drink = this.items[id]?.kind === 'dish' ? this.dishes[id]?.kind === 'drink' : this.items[id]?.store === 'cask';
    if (course === 'drink' || drink) return course === 'drink' && drink;
    const t = this.traits(id);
    if (course === 'snack') return true;
    if (course === 'dessert') return t.includes('sweet');
    return t.some((x) => ['hearty', 'meaty', 'fishy'].includes(x)) || (this.dishes[id]?.components.length ?? 1) > 1;
  }

  /** Which course something served is (a dish's, or a snack served as it is). */
  course(id: string): Course {
    return this.dishes[id]?.course ?? this.items[id]?.course ?? 'snack';
  }

  /** What a guest might ask for something by: how it was cooked, and its tags ("baked", "meaty"...). */
  traits(id: string): string[] {
    return this.dishes[id]?.traits ?? this.items[id]?.traits ?? [];
  }

  /** How much prep is behind something served. */
  complexity(id: string): number {
    return this.dishes[id]?.complexity ?? this.items[id]?.complexity ?? 0;
  }

  /** Whether something can be served: a dish, or a snack served as it is. */
  servable(id: string): boolean {
    return !!this.dishes[id] || this.snacks.includes(id);
  }

  /** The tags of something served: a dish's, or a snack's own. */
  dishTags(id: string): string[] {
    return this.dishes[id]?.tags ?? this.items[id]?.tags ?? [];
  }

  /** A dish plated: its components, and what it's served on. */
  dish(id: string): DishData {
    const d = this.dishes[id];
    if (!d) throw new Error(`Unknown dish "${id}"`);
    return d;
  }

  item(id: string): ItemData {
    const it = this.items[id];
    if (!it) throw new Error(`Unknown item "${id}"`);
    return it;
  }

  itemName(id: string): string {
    return this.items[id]?.name ?? id;
  }

  /** What a shop pays the player for one of an item. */
  sellPrice(id: string): number {
    return Math.max(1, Math.round(this.item(id).value * this.economy.sell_ratio));
  }

  /** Which custom shop piece a piece of art is (a stall, a shop, a counter). */
  shopKind(art: string): ShopKind {
    const look = withFacing(art, 'down'); // a stall's looks face down; it turns
    const k = (Object.keys(this.pieces) as ShopKind[]).find((kind) => this.pieces[kind].looks.includes(look));
    if (!k) throw new Error(`"${art}" isn't a custom shop's look`);
    return k;
  }

  /**
   * A custom shop piece placed in a map (its own id) selling one theme or several (a general store):
   * made a shop like any other, with its own stock under "<id>:<kind>:<themes>" (so changing what it
   * sells is a fresh start). A shop carries much more than a stall (see SHOP_SHELF). Its goods are
   * every theme's; it's open from the earliest opening to the latest close.
   * Returns the shop's id.
   */
  customShop(id: string, themes: string[], kind: ShopKind): string {
    if (!themes.length) throw new Error(`Custom shop "${id}" sells nothing`);
    const sorted = [...new Set(themes)].sort();
    const ts = sorted.map((name) => {
      const t = this.themes[name];
      if (!t) throw new Error(`Unknown shop theme "${name}"`);
      return t;
    });
    const stall = kind === 'stall';
    const goods = [...new Map(ts.flatMap((t) => t.pool).map((e) => [e.item, e])).values()];
    const pool = stall ? goods : goods.map((e) => ({ ...e, daily_qty: e.daily_qty * SHOP_STOCK }));
    const one = ts.length === 1 ? ts[0] : null;
    const key = `${id}:${kind}:${sorted.join('+')}`;
    const shop = (this.shops[key] ??= {
      name: '', building: null, buys: pool.map((e) => e.item), market: stall, pool, always: [],
      shelf: stall ? (one ? one.shelf : Math.min(STALL_SHELF, ts.reduce((n, t) => n + t.shelf, 0))) : Math.min(SHOP_SHELF, pool.length),
      hours: [Math.min(...ts.map((t) => t.hours[0])), Math.max(...ts.map((t) => t.hours[1]))],
    });
    shop.name = one ? (stall ? one.stall : one.shop) : stall ? 'General Stall' : 'General Store';
    return key;
  }

  shop(id: string): ShopData {
    const s = this.shops[id];
    if (!s) throw new Error(`Unknown shop "${id}"`);
    return s;
  }

  /** The furniture item a placed piece is (by its art), if it's one that can be packed up. */
  furnitureOf(sprite: string): string | undefined {
    return Object.keys(this.items).find((id) => this.items[id].prop?.sprite === sprite);
  }

  forageNode(id: string): ForageNodeData {
    const n = this.forageNodes[id];
    if (!n) throw new Error(`Unknown forage node "${id}"`);
    return n;
  }
}
