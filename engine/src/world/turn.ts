/**
 * Turning pieces, in the editor and when carrying furniture in play. Floor, wall and table-top pieces
 * turn freely (any angle), except stairs and doors. Standing pieces can't (the art is drawn
 * from one viewpoint), but where the art comes in facings (a cart facing left, up, right, down; a market
 * stall in all eight, the diagonals too), turning steps round through those instead.
 */
import type { Assets } from '../core/assets';
import type { PlacedProp } from '../world/layout';

/** Facings, clockwise round from the top of the screen; one word each, the last word of the art's name ("_upright"). */
export const FACINGS = ['up', 'upright', 'right', 'downright', 'down', 'downleft', 'left', 'upleft'];

/** Keep an angle in (-180, 180], whole degrees; 0 means unturned. */
export function normalise(deg: number): number {
  const d = Math.round((((deg % 360) + 540) % 360) - 180);
  return d === -180 ? 180 : d;
}

/** The art's name with its facing word swapped for the next facing round that it's drawn in (clockwise for steps > 0), if any. */
function nextFacing(name: string, steps: number, has: (n: string) => boolean): string | null {
  const parts = name.split('_');
  const i = parts.findIndex((p) => FACINGS.includes(p));
  if (i < 0) return null;
  const k = FACINGS.indexOf(parts[i]);
  const n8 = FACINGS.length;
  for (let s = 1; s < n8; s++) {
    const turned = [...parts];
    turned[i] = FACINGS[(k + s * Math.sign(steps) + n8 * 2) % n8];
    const n = turned.join('_');
    if (has(n)) return n;
  }
  return null;
}

/** The art's facing word (its last word, if a facing), or null. */
export function facingOf(name: string): string | null {
  const last = name.split('_').pop()!;
  return FACINGS.includes(last) ? last : null;
}

/** The same art in another facing: its facing word swapped (art with no facing word is left as it is). */
export function withFacing(name: string, facing: string | null): string {
  const f = facingOf(name);
  return f && facing ? name.slice(0, -f.length) + facing : name;
}

/** Art that leads somewhere: stairs and doors (their way through is straight in from below). */
export const PASSAGE_ART = new Set(['stairs_up', 'stairs_down', 'wall_door']);

/** Floor, wall and table-top pieces turn freely, except stairs and doors. */
export function canTurnFreely(p: PlacedProp): boolean {
  return p.layer !== undefined && !PASSAGE_ART.has(String(p.sprite));
}

/**
 * Turn a piece: floor and wall pieces by `deg`; a standing piece with facings to its next facing (one step
 * in the direction of deg). Returns false if it can't turn.
 */
export function turn(p: PlacedProp, deg: number, assets: Assets): boolean {
  if (canTurnFreely(p)) {
    const r = normalise((p.rot ?? 0) + deg);
    if (r) p.rot = r;
    else delete p.rot;
    return true;
  }
  if (typeof p.sprite !== 'string' || !deg) return false;
  const anim = p.sprite.startsWith('anim:');
  const name = anim ? p.sprite.slice(5) : p.sprite;
  const next = nextFacing(name, deg, anim ? (n) => assets.hasAnimation(n) : (n) => assets.hasFrame(n));
  if (!next) return false;
  p.sprite = anim ? `anim:${next}` : next;
  return true;
}
