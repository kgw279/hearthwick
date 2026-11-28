/**
 * Starting layouts for new maps: blank canvases, built out from there (both kinds grow as you build past
 * their edges). An interior is nothing at all yet: paint floor and it walls itself in. An outdoor map is
 * nothing yet either: paint ground and the map is what you paint. Each has a "start" spawn.
 */
import type { Layout } from '../world/layout';

/** Exits of an interior lead here until linked to a building (with the editor's "Door to"). */
export const UNLINKED = 'unlinked';

/** A blank interior: no floor or walls yet, just where the editor starts. */
export function blankInterior(id: string): Layout {
  return { id, backdrop: '#221c2c', ground: { type: 'room', rows: ['.'], floor: ['ww', 'ww'] }, spawns: { start: { x: 0, y: 0, facing: 'down' } }, exits: [], props: [] };
}

/** A blank outdoor map: an empty canvas (w x h 32px cells; it grows past its edges as you paint). */
export function blankOutdoor(id: string, w = 12, h = 8): Layout {
  return {
    id,
    ground: { type: 'tiles', rows: Array.from({ length: h * 2 }, () => '-'.repeat(w * 2)) }, // 16px cells, unpainted
    spawns: { start: { x: Math.floor(w / 2), y: Math.floor(h / 2), facing: 'down' } },
    exits: [],
    props: [],
  };
}
