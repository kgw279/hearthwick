/**
 * The editor's palette: everything placeable, grouped the way you'd look for it. Built from the atlas
 * and gamedata at startup, so new art and new forage or shops show up without touching the editor.
 */
import type { Assets } from '../core/assets';
import type { Content } from '../game/data';
import type { PlacedProp } from '../world/layout';
import { CONTAINERS } from '../world/containers';

export interface PaletteItem { name: string; prop: PlacedProp }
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
  if (/^bridge_(ew|ns)_/.test(name)) return { layer: 'floor' }; // walked on (its deck carries you over water)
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
  { name: 'Town', sheets: ['props', 'buildings', 'bridges', 'farm', 'carts', 'wagons', 'wagons_ns'], template: {} },
  // trees, bushes, rocks; and every wild plant's look (ready, and picked: the nest with eggs, and without)
  { name: 'Nature', sheets: ['trees', 'foliage', 'forage'], template: {} },
  { name: 'Animals', sheets: ['animals', 'ambient'], template: {}, living: true },
  { name: 'Food', sheets: ['food'], template: { collider: null } },
];

/** A shop's building, as placed: it blocks its lower half, and you shop from in front of its door. */
const BUILDING = { collider: 'house', sortOffset: 60, use: { x: 16, y: 54, w: 32, h: 22 } };

/**
 * Art that belongs to a shop (its building, or the market's stall) comes with that shop wherever it's
 * picked from, so a placed store or stall always opens its shop.
 */
function shopPlacement(content: Content): Map<string, Partial<PlacedProp>> {
  const out = new Map<string, Partial<PlacedProp>>();
  for (const [id, s] of Object.entries(content.shops)) {
    if (!s.building) continue;
    if (s.market) out.set(s.building, { collider: s.building, behavior: { type: 'market', shop: id } });
    else out.set(s.building, { ...BUILDING, behavior: { type: 'shop', shop: id } });
  }
  return out;
}

export function buildPalette(assets: Assets, content: Content): Category[] {
  const bySheet = new Map(assets.sheets.map((s) => [s.name, s]));
  const shops = shopPlacement(content);
  const place = (name: string): Partial<PlacedProp> => shops.get(name) ?? placement(name);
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
        if (RETIRED.test(f)) continue;
        items.push({ name: f, prop: { ...g.template, ...place(f), sprite: f, x: 0, y: 0 } });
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
  // pieces that do something, made from art kept in other sheets: the town well (draws water); a
  // custom stall and shop (themed in the editor: "Shop theme"; given their own id when placed)
  const theme = Object.keys(content.themes)[0];
  out.find((c) => c.name === 'Town')?.items.push(
    { name: 'well', prop: { sprite: 'water_well_ready', x: 0, y: 0, collider: 'well', behavior: { type: 'draw_water' } } },
    { name: 'custom stall', prop: { sprite: 'market_stall', x: 0, y: 0, collider: 'market_stall', behavior: { type: 'custom_shop', id: '', theme } } },
    { name: 'custom shop', prop: { sprite: 'general_store', x: 0, y: 0, ...BUILDING, behavior: { type: 'custom_shop', id: '', theme } } },
  );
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
  // harvestable forage and the shops come from gamedata, with their behaviors attached
  out.push({
    name: 'Forage',
    items: Object.keys(content.forageNodes).map((n) => ({ name: n, prop: { x: 0, y: 0, collider: 'forage', behavior: { type: 'forage', node: n } } })),
  });
  out.push({
    name: 'Counters',
    items: Object.keys(content.shops).map((id) => ({
      name: `${id} counter`,
      prop: { sprite: 'bar_counter', x: 0, y: 0, behavior: { type: 'shop', shop: id } },
    })),
  });
  return out;
}
