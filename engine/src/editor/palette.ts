/**
 * The editor's palette: everything placeable, grouped the way you'd look for it. Built from the atlas
 * and gamedata at startup, so new art and new forage show up without touching the editor.
 */
import type { Assets } from '../core/assets';
import type { Content, ShopKind } from '../game/data';
import type { PlacedProp } from '../world/layout';
import { CONTAINERS } from '../world/containers';

/** One way a piece can look: its art, and what that shows ("with apples", "carrots, picked"). */
export interface Variant { sprite: string; label: string }
/** A placeable piece. One with variants is one entry for all of them, customized once it's placed. */
export interface PaletteItem { name: string; prop: PlacedProp; variants?: Variant[] }
export interface Category { name: string; items: PaletteItem[] }

type Template = Omit<PlacedProp, 'x' | 'y' | 'sprite'>;

/** Art that lies on the floor (no collider, drawn under everything standing). */
const FLOOR = /rug|runner|mat\b|doormat|carpet|^stairs_/;
/** Art that hangs on a wall (no collider, drawn over the wall). */
const WALL = /^deco_|^wall_|^shelf_jars$|^room_plaque$/;
/** Art that sits on top of furniture: place settings and things set on a table. */
const TOP = /^place_setting|^salt_cellar|^pepper_mill/;
/** Low plants you walk through. */
const WALK_THROUGH = /^(tall_grass|reeds|wildflowers|mushroom_ring)$/;
/** Old art no longer offered: tables with the dishes drawn on (tables are bare now, with place settings set on them). */
const RETIRED = /^dining_table/;

/**
 * How an item from the art is placed by default: its layer, and what it does (a container gets its
 * storage; its id is given when it's placed, see the editor).
 */
function placement(name: string): Partial<PlacedProp> {
  const box = CONTAINERS[name];
  // a container keeps its layer too (wall shelves hang on the wall and hold prepped food)
  if (box) return { ...(WALL.test(name) ? { layer: 'wall' as const } : {}), behavior: { type: 'storage', id: '', slots: box.slots } };
  if (FLOOR.test(name)) return { layer: 'floor' };
  if (WALL.test(name)) return { layer: 'wall' };
  if (TOP.test(name)) return { layer: 'top' };
  if (name === 'wash_tub') return { behavior: { type: 'wash' } };
  if (/^bridge_(ew|ns)_/.test(name)) return { layer: 'floor' }; // a bridge's end, where its deck meets the bank: walked over
  if (WALK_THROUGH.test(name)) return { collider: null };
  if (/_tree$|^sapling$/.test(name)) return { collider: 'trunk' }; // a big tree blocks at its trunk
  if (/_(ready|harvested)$/.test(name)) return { collider: 'forage' }; // a wild plant's look, without harvesting
  if (name === 'fireplace') return { behavior: { type: 'hearth' } }; // guests wait by it; it has its own menu
  if (/^table_\d$/.test(name)) return { collider: name }; // a table blocks its whole top, not just its legs
  if (/^house_/.test(name)) return { collider: 'house' };
  if (/^fence/.test(name)) return { collider: name }; // a fence blocks the line of its rails
  return {};
}

/** Groups: which atlas sheets they draw from and how their items are placed by default. */
const GROUPS: Array<{ name: string; sheets: string[]; template: Template; living?: boolean }> = [
  { name: 'Furniture', sheets: ['furniture', 'interior', 'stairs', 'tableware'], template: {} },
  { name: 'Tables', sheets: ['tables', 'chairs'], template: {} },
  { name: 'Kitchen', sheets: ['stations', 'plating', 'animated'], template: {} },
  { name: 'Town', sheets: ['props', 'buildings', 'bridges_ns', 'bridges_ew', 'farm', 'carts', 'wagons', 'wagons_ns'], template: {} },
  // trees, bushes, rocks; and every wild plant's look (ready, and picked: the nest with eggs, and without)
  { name: 'Nature', sheets: ['trees', 'foliage', 'forage'], template: {} },
  { name: 'Animals', sheets: ['animals', 'ambient'], template: {}, living: true },
  { name: 'Food', sheets: ['food'], template: { collider: null } },
];

/**
 * Pieces with variants: one entry in the picker each, with its looks chosen once placed (Customize).
 * The crops share a plot (any crop, growing or picked); the wild berry bush has berries of several kinds,
 * or none; every other wild plant is ready, or picked over.
 */
const CROPS: Record<string, string> = {
  carrot_patch: 'carrots', potato_patch: 'potatoes', onion_patch: 'onions', cress_patch: 'cress', herb_patch: 'herbs',
  oat_patch: 'oats', wild_wheat: 'wheat', tomato_vine: 'tomatoes',
};
const BERRIES: Record<string, string> = {
  berry_bush_ready: 'elderberries', blueberry_bush: 'blueberries', raspberry_bush: 'raspberries', blackberry_bush: 'blackberries',
  gooseberry_bush: 'gooseberries', berry_bush_harvested: 'no berries',
};
/** Wild plants (art "<name>_ready" / "<name>_harvested"): the piece's name, and its two looks. */
const PAIRS: Record<string, [string, string, string]> = {
  apple_tree: ['apple tree', 'with apples', 'no apples'], oak_tree: ['acorn oak', 'with acorns', 'no acorns'],
  bird_nest: ['bird nest', 'with eggs', 'empty'], beehive: ['beehive', 'full of honey', 'no honey'],
  mushroom_patch: ['mushroom patch', 'mushrooms', 'picked'], fishing_spot: ['fishing spot', 'fish rising', 'still'],
  game_trail: ['game trail', 'fresh tracks', 'cold'],
};
/** Art not offered as a piece of its own: the town well's look (the "well" piece draws water). */
const NOT_A_PIECE = /^water_well_/;

function families(): Array<{ name: string; variants: Variant[] }> {
  return [
    { name: 'crop plot', variants: Object.entries(CROPS).flatMap(([k, crop]) => [
      { sprite: `${k}_ready`, label: crop }, { sprite: `${k}_harvested`, label: `${crop}, picked` }]) },
    { name: 'berry bush', variants: Object.entries(BERRIES).map(([sprite, label]) => ({ sprite, label })) },
    ...Object.entries(PAIRS).map(([k, [name, ready, picked]]) => ({
      name, variants: [{ sprite: `${k}_ready`, label: ready }, { sprite: `${k}_harvested`, label: picked }],
    })),
  ];
}

/** The custom shop pieces (a stall, a shop, a counter): placed selling the first theme, then customized. */
function shopPieces(content: Content): PaletteItem[] {
  const theme = Object.keys(content.themes)[0];
  return (Object.keys(content.pieces) as ShopKind[]).map((kind) => {
    const piece = content.pieces[kind];
    return { name: piece.name, prop: { sprite: piece.looks[0], x: 0, y: 0, ...piece.prop, behavior: { type: 'custom_shop', id: '', themes: [theme] } } };
  });
}

/** Which family a piece of art belongs to (its variants), for every piece with more than one look. */
export function variantsOf(palette: Category[]): Map<string, Variant[]> {
  const out = new Map<string, Variant[]>();
  for (const c of palette) for (const it of c.items) for (const v of it.variants ?? []) out.set(v.sprite, it.variants!);
  return out;
}

export function buildPalette(assets: Assets, content: Content): Category[] {
  const bySheet = new Map(assets.sheets.map((s) => [s.name, s]));
  // a family's art is offered once, as the family; a shop piece's looks only as that piece (a house stays a house)
  const fams = families();
  const famOf = new Map(fams.flatMap((f) => f.variants.map((v) => [v.sprite, f] as const)));
  const shopLooks = new Set(Object.values(content.pieces).flatMap((p) => p.looks).filter((l) => !/^house_|^bar_counter$/.test(l)));
  const seen = new Set<string>();
  const place = placement;
  const out: Category[] = [];
  const decor: PaletteItem[] = []; // filled as the groups are read; shown right after Furniture
  for (const g of GROUPS) {
    const items: PaletteItem[] = [];
    for (const name of g.sheets) {
      const s = bySheet.get(name);
      if (!s) continue;
      const inAnim = new Set(s.animations.flatMap((a) => assets.animation(a)));
      for (const a of s.animations) {
        if (g.living && /walk|run/.test(a)) continue; // a walk cycle on the spot looks wrong
        items.push({ name: a, prop: { ...g.template, ...place(a), sprite: `anim:${a}`, x: 0, y: 0, fps: 4 } });
      }
      for (const f of s.frames) {
        if (inAnim.has(f) && !(g.living && f.endsWith('_idle'))) continue;
        if (RETIRED.test(f) || NOT_A_PIECE.test(f) || shopLooks.has(f)) continue;
        const fam = famOf.get(f);
        if (fam && seen.has(fam.name)) continue;
        if (fam) seen.add(fam.name);
        const sprite = fam ? fam.variants[0].sprite : f;
        items.push({ name: fam?.name ?? f, prop: { ...g.template, ...place(sprite), sprite, x: 0, y: 0 }, variants: fam?.variants });
      }
    }
    // floor and wall pieces (rugs, stairs, pictures, windows, shelves) go in a tab of their own;
    // things set on tables stay with the tables
    const isDecor = (it: PaletteItem) => (it.prop.layer === 'floor' || it.prop.layer === 'wall') && !/^bridge_/.test(it.name);
    decor.push(...items.filter(isDecor));
    const standing = items.filter((it) => !isDecor(it));
    if (standing.length) out.push({ name: g.name, items: standing });
    if (g.name === 'Furniture') out.push({ name: 'Decor', items: decor });
  }
  // pieces that do something, made from art kept in other sheets: the town well (draws water); the
  // custom shop pieces (what they sell and how they look: Customize, when placed; given their own id)
  const [stall, shop, counter] = shopPieces(content);
  out.find((c) => c.name === 'Town')?.items.push(
    { name: 'well', prop: { sprite: 'water_well_ready', x: 0, y: 0, collider: 'well', behavior: { type: 'draw_water' } } }, stall, shop);
  out.find((c) => c.name === 'Furniture')?.items.push(counter);
  // people to talk to: each character and guest, standing (their line is set in the map file)
  const people = ['characters', 'guests'].flatMap((n) => bySheet.get(n)?.frames.filter((f) => f.endsWith('_down_idle')) ?? []);
  out.push({
    name: 'People',
    items: people.map((f) => {
      const who = f.replace(/_down_idle$/, '');
      const name = who.charAt(0).toUpperCase() + who.slice(1).replace(/_/g, ' ');
      return { name: who, prop: { sprite: f, x: 0, y: 0, collider: 'npc', behavior: { type: 'talk', who: name, line: 'Hello there!' } } };
    }),
  });
  // harvestable forage comes from gamedata, with its behavior attached
  out.push({
    name: 'Forage',
    items: Object.keys(content.forageNodes).map((n) => ({ name: n, prop: { x: 0, y: 0, collider: 'forage', behavior: { type: 'forage', node: n } } })),
  });
  return out;
}
