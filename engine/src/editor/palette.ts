/**
 * The editor's palette: everything placeable, grouped the way you'd look for it. Built from the atlas
 * and gamedata at startup, so new art and new forage show up without touching the editor.
 */
import type { Assets } from '../core/assets';
import type { Content, ShopKind } from '../game/data';
import type { PlacedProp } from '../world/layout';
import { CONTAINERS } from '../world/containers';

/** The exit piece's art: an exit is painted to size and leads to another map (not seen in play). */
export const EXIT_ART = 'exit_marker';
/** The spawn piece's art: a place you arrive in a map (where exits and doors bring you; not seen in play). */
export const SPAWN_ART = 'spawn_marker';

/**
 * One of the ways a piece can be: what it shows ("carrots", "blueberries", "blue"), what it changes on
 * the piece (its art, or the wild plant it is), and its key (see pieceKey).
 */
export interface Variant { key: string; label: string; apply: Partial<PlacedProp> }

/** What tells a piece's variants apart: the wild plant it is (a forage piece), or its art. */
export function pieceKey(p: PlacedProp): string {
  return p.behavior?.type === 'forage' ? `forage:${p.behavior.node}` : String(p.sprite);
}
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
  if (name === 'signpost') return { behavior: { type: 'read', text: 'A signpost.' } }; // its words: Edit text (menu)
  if (/^bridge_(ew|ns)_/.test(name)) return { layer: 'floor' }; // a bridge's end, where its deck meets the bank: walked over
  if (WALK_THROUGH.test(name)) return { collider: null };
  if (/_tree$|^sapling$/.test(name)) return { collider: 'trunk' }; // a big tree blocks at its trunk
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
  // trees, bushes, rocks (wild plants that are picked are in Forage: they work wherever they're placed)
  { name: 'Nature', sheets: ['trees', 'foliage'], template: {} },
  { name: 'Animals', sheets: ['animals', 'ambient'], template: {}, living: true },
  { name: 'Food', sheets: ['food'], template: { collider: null } },
];

/**
 * Pieces with variants: one entry in the picker each, with which one chosen once placed (Customize).
 * The crops share a plot (any crop); the wild berry bush comes with several kinds of berry. Each is a
 * wild plant (forage) like any other: it grows, is picked, and grows again.
 */
const CROPS: Record<string, string> = {
  carrot_patch: 'carrots', potato_patch: 'potatoes', onion_patch: 'onions', cress_patch: 'cress', herb_patch: 'herbs',
  oat_patch: 'oats', wild_wheat: 'wheat', tomato_vine: 'tomatoes',
};
const BERRIES: Record<string, string> = {
  berry_bush: 'elderberries', blueberry_bush: 'blueberries', raspberry_bush: 'raspberries', blackberry_bush: 'blackberries',
  gooseberry_bush: 'gooseberries',
};
/** Wild plants by a plainer name. */
const PLANT_NAMES: Record<string, string> = { oak_tree: 'acorn oak', water_well: 'spring well' };

function forageFamilies(): Array<{ name: string; variants: Variant[] }> {
  const of = (nodes: Record<string, string>) => Object.entries(nodes).map(([node, label]) => ({
    key: `forage:${node}`, label, apply: { behavior: { type: 'forage' as const, node } },
  }));
  return [{ name: 'crop plot', variants: of(CROPS) }, { name: 'berry bush', variants: of(BERRIES) }];
}

/** The forage pieces: every wild plant, harvestable; the crops and berry bushes one piece each, with variants. */
function foragePieces(content: Content): PaletteItem[] {
  const fams = forageFamilies();
  const done = new Set<string>();
  const out: PaletteItem[] = [];
  for (const n of Object.keys(content.forageNodes)) {
    const fam = fams.find((f) => f.variants.some((v) => v.key === `forage:${n}`));
    if (fam && done.has(fam.name)) continue;
    if (fam) done.add(fam.name);
    const node = fam ? (fam.variants[0].apply.behavior as { node: string }).node : n;
    out.push({
      name: fam?.name ?? PLANT_NAMES[n] ?? n.replace(/_/g, ' '),
      prop: { x: 0, y: 0, collider: 'forage', behavior: { type: 'forage', node } },
      variants: fam?.variants,
    });
  }
  return out;
}

/** The custom shop pieces (a stall, a shop, a counter): placed selling the first theme, then customized. */
function shopPieces(content: Content): PaletteItem[] {
  const theme = Object.keys(content.themes)[0];
  return (Object.keys(content.pieces) as ShopKind[]).map((kind) => {
    const piece = content.pieces[kind];
    return { name: piece.name, prop: { sprite: piece.looks[0], x: 0, y: 0, ...piece.prop, behavior: { type: 'custom_shop', id: '', themes: [theme] } } };
  });
}

/** Every piece with variants (by its key, see pieceKey): its family's name and variants. */
export function variantsOf(palette: Category[]): Map<string, { name: string; variants: Variant[] }> {
  const out = new Map<string, { name: string; variants: Variant[] }>();
  for (const c of palette) for (const it of c.items) for (const v of it.variants ?? []) out.set(v.key, { name: it.name, variants: it.variants! });
  return out;
}

export function buildPalette(assets: Assets, content: Content): Category[] {
  const bySheet = new Map(assets.sheets.map((s) => [s.name, s]));
  // a shop piece's looks are offered only as that piece (a house stays a house)
  const shopLooks = new Set(Object.values(content.pieces).flatMap((p) => p.looks).filter((l) => !/^house_|^bar_counter$/.test(l)));
  const isShopLook = (f: string) => shopLooks.has(f) || /^market_stall_/.test(f); // a stall's looks in every facing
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
        // an animal can be petted
        const pet = name === 'animals' ? { behavior: { type: 'pet' as const } } : {};
        items.push({ name: a, prop: { ...g.template, ...place(a), ...pet, sprite: `anim:${a}`, x: 0, y: 0, fps: 4 } });
      }
      for (const f of s.frames) {
        if (inAnim.has(f) && !(g.living && f.endsWith('_idle'))) continue;
        if (RETIRED.test(f) || isShopLook(f) || f === EXIT_ART || f === SPAWN_ART) continue;
        items.push({ name: f, prop: { ...g.template, ...place(f), ...(name === 'animals' ? { behavior: { type: 'pet' as const } } : {}), sprite: f, x: 0, y: 0 } });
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
    { name: 'exit', prop: { sprite: EXIT_ART, x: 0, y: 0, collider: null } }, // painted to size: see the editor
    { name: 'spawn', prop: { sprite: SPAWN_ART, x: 0, y: 0, collider: null } }, // where exits bring you: see the editor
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
  // wild plants to pick (from gamedata), with their behavior attached
  out.push({ name: 'Forage', items: foragePieces(content) });
  return out;
}
