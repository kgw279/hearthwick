/**
 * Exits painted in the editor: an area of a map that takes you to a spawn (a place to arrive) in
 * another map, chosen in the editor.
 */
import type { Rect } from '../core/geom';
import type { Facing } from '../world/scene';
import type { Layout, LayoutExit, LayoutSpawn } from '../world/layout';

const TILE = 32;

/** A map's size in pixels. */
export function mapPixels(l: Layout): { w: number; h: number } {
  const g = l.ground;
  const k = g.type === 'tiles' ? 16 : TILE;
  return { w: g.rows[0].length * k, h: g.rows.length * k };
}

/** An exit's area in pixels, however it's written. */
export function exitArea(e: LayoutExit): Rect {
  return 'area' in e ? e.area : { x: e.cell[0] * TILE, y: e.cell[1] * TILE, w: TILE, h: TILE };
}

/**
 * Where you arrive by an exit (just inside it, one tile in from it, facing away from it), and which way
 * it leads out: off the edge it's nearest (within a tile), or straight on (in the middle of the map).
 */
function arrival(area: Rect, l: Layout): { spawn: LayoutSpawn; dir?: Facing } {
  const { w, h } = mapPixels(l);
  const cx = Math.floor((area.x + area.w / 2) / TILE);
  const cy = Math.floor((area.y + area.h / 2) / TILE);
  const edges: Array<[number, Facing]> = [[area.x, 'left'], [w - (area.x + area.w), 'right'], [area.y, 'up'], [h - (area.y + area.h), 'down']];
  const [near, dir] = edges.reduce((a, b) => (b[0] < a[0] ? b : a));
  const maxX = Math.max(0, Math.floor(w / TILE) - 1);
  const maxY = Math.max(0, Math.floor(h / TILE) - 1);
  const clamp = (x: number, y: number) => ({ x: Math.min(maxX, Math.max(0, x)), y: Math.min(maxY, Math.max(0, y)) });
  if (near > TILE) {
    // in the middle of the map (a door, a gap): you come out just below it
    return { spawn: { ...clamp(cx, Math.floor((area.y + area.h) / TILE)), facing: 'down' } };
  }
  const inward: Record<Facing, [number, number, Facing]> = {
    left: [Math.floor((area.x + area.w) / TILE), cy, 'right'], right: [Math.floor(area.x / TILE) - 1, cy, 'left'],
    up: [cx, Math.floor((area.y + area.h) / TILE), 'down'], down: [cx, Math.floor(area.y / TILE) - 1, 'up'],
  };
  const [x, y, facing] = inward[dir];
  return { spawn: { ...clamp(x, y), facing }, dir };
}

/**
 * Make the area of `here` an exit to spawn `spawn` of map `to` (it leads off the edge it's nearest, if
 * it's at one). An exit already covering the same area is replaced. Returns the exit.
 */
export function linkExit(here: Layout, area: Rect, to: string, spawn: string): LayoutExit {
  here.exits = here.exits.filter((e) => {
    const a = exitArea(e);
    return !(a.x === area.x && a.y === area.y && a.w === area.w && a.h === area.h);
  });
  const { dir } = arrival(area, here);
  const exit: LayoutExit = { area, to, spawn, ...(dir ? { dir } : {}) };
  here.exits.push(exit);
  return exit;
}
