/**
 * Outdoor ground: a fine character grid (16px cells) composited per pixel into one image, so every
 * terrain blends into every other terrain it touches, whatever the mix.
 *
 *   .  grass   d  dirt (roads, paths)   f  farmland   c  cobblestone   s  town-square pavers   w  water
 *   b  bridge deck (wooden planks laid over water, railed along its sides)
 *   r  rock wall (a retaining wall of stone)   k  earth bank (a natural wall of soil and stones)
 *   e  earth wall (a cliff of the land: a raised level, its grass or dirt lip hanging over a shaded face)
 *   -  nothing (not yet built: the map is only what's painted, and its edges blend into the dark)
 *
 * Terrain is layered, bottom to top: grass, dirt, farmland, cobble, pavers, water, bridge deck, rock, bank, earth wall. Each terrain's shape comes
 * from its painted cells (see field.ts): one cell is a narrow-path-sized patch, and painting more
 * cells widens it. Each pixel shows its top layer, with edge colours where layers meet (dirt lip,
 * grass fringe, kerbs, earth bank, foam, shallows); textures and colours come from the art pack.
 * Rock walls and earth banks stand up out of the ground. Along the upper edge of one is its top: the
 * ground painted there (grass, dirt, cobbles...), drawn as that ground with no edge, so it runs on
 * seamlessly from the ground above; below that is its face, so painting it taller makes a taller wall.
 * The face is outlined at its sides and foot, shades the ground at its foot, and blocks. An earth wall
 * is drawn more fully: the grass (or dirt) on its top hangs over the face in a ragged lip with a dark
 * line under it, the face darkens toward its foot, its left side catches the light and its right side
 * is in shade, its bottom corners are rounded off, and it casts a soft shadow on the ground below.
 * A bridge deck is ground laid across water, as long as it's painted: its planks run across the way it
 * goes (the longer way of the painted run), with a rail along each side that's over water and open
 * ends on land (the end pieces are props), and its edge and shadow on the water to its south.
 * Water and rock collision is the layer itself, per pixel. Walking speed depends on the surface:
 * slow on grass and farmland, normal on dirt, fast on cobbles and pavers.
 * Painting can update just the changed area.
 */
import type { Assets } from '../core/assets';
import type { Renderer } from '../core/renderer';
import { hash2, type Rect } from '../core/geom';
import { loopFrame } from '../core/anim';
import { CELL, inside } from './field';
import type { Ground } from './ground';

/** Size of a map tile: spawns, exits and interior walls are placed on this grid. */
export const TILE = 32;

const WATER_FRAMES = ['water_f0', 'water_f1', 'water_f2', 'water_f3'];

/** Layers bottom to top: the character painted for each, and how much its edge wobbles. */
const GRASS = 0;
const DIRT = 1;
const FARM = 2;
const COBBLE = 3;
const PAVERS = 4;
const WATER = 5;
const DECK = 6;
const ROCK = 7;
const BANK = 8;
const CLIFF = 9;
/** Nothing: unpainted (shown as the dark beyond, and not walkable). */
const VOID = 10;
/** Rock walls, earth banks and earth walls stand up out of the ground. */
const WALL_CHS = new Set(['r', 'k', 'e']);
const isWall = (t: number) => t >= ROCK && t <= CLIFF;
/** Rows of a wall's column that show its top (the ground painted there) before its face begins. */
const ROCK_TOP = 7;
/** How dark the shade at the foot of rock is (multiplies the ground's colour). */
const SHADE = 0.7;
/** An earth wall's face: how far down its rows are counted (for its shading), its shadow's reach below it. */
const FACE_DEPTH = 24;
const CLIFF_SHADOW = 6;
/** Walking speed on each layer (1 = dirt). */
const SPEED = [0.8, 1, 0.8, 1.25, 1.25, 1, 1.15, 1, 1, 1, 1];
const LAYERS: Array<{ ch: string; layer: number; wobble: number }> = [
  { ch: 'd', layer: DIRT, wobble: 0.22 },
  { ch: 'f', layer: FARM, wobble: 0.04 },
  { ch: 'c', layer: COBBLE, wobble: 0.04 },
  { ch: 's', layer: PAVERS, wobble: 0.04 },
  { ch: 'w', layer: WATER, wobble: 0.2 },
  { ch: 'b', layer: DECK, wobble: 0 }, // sawn planks: whole cells (see update)
  { ch: 'r', layer: ROCK, wobble: 0.03 }, // laid stone: near-straight
  { ch: 'k', layer: BANK, wobble: 0.22 }, // natural: it wanders
  { ch: 'e', layer: CLIFF, wobble: 0.12 }, // the land's own edge: gently uneven
  { ch: '-', layer: VOID, wobble: 0.18 }, // the edge of what's built: natural
];

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Base textures and edge colours, read once per Assets and shared by every map. */
interface Kit {
  bases: {
    grass: ImageData[]; flowers: ImageData; dirt: ImageData[]; farm: ImageData; cobble: ImageData[]; pavers: ImageData[]; water: ImageData[];
    cliffFace: ImageData; cliffEarth: ImageData; cliffWall: ImageData; deck: ImageData;
  };
  edges: Record<keyof Assets['terrain']['edges'], [number, number, number]>;
}
const kits = new WeakMap<Assets, Kit>();

export function tilePixels(assets: Assets): (name: string) => ImageData {
  const c = document.createElement('canvas');
  c.width = TILE;
  c.height = TILE;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return (name: string) => {
    const f = assets.frame(name);
    ctx.clearRect(0, 0, TILE, TILE);
    ctx.drawImage(f.img, f.x, f.y, TILE, TILE, 0, 0, TILE, TILE);
    return ctx.getImageData(0, 0, TILE, TILE);
  };
}

function kitFor(assets: Assets): Kit {
  const hit = kits.get(assets);
  if (hit) return hit;
  const t = assets.terrain;
  const pixels = tilePixels(assets);
  const kit: Kit = {
    bases: {
      grass: t.bases.grass.map(pixels), flowers: pixels('grass_flowers'), dirt: t.bases.dirt.map(pixels), farm: pixels('farmland'),
      cobble: t.bases.cobble.map(pixels), pavers: t.bases.pavers.map(pixels), water: t.bases.water.map(pixels),
      cliffFace: pixels(t.bases.cliff_face), cliffEarth: pixels(t.bases.cliff_earth), cliffWall: pixels(t.bases.cliff_wall), deck: pixels(t.bases.bridge_deck),
    },
    edges: Object.fromEntries(Object.entries(t.edges).map(([k, v]) => [k, rgb(v)])) as Kit['edges'],
  };
  kits.set(assets, kit);
  return kit;
}

export class TileMap implements Ground {
  /** Size in fine cells. */
  readonly w: number;
  readonly h: number;
  private readonly kit: Kit;
  private readonly canvas: HTMLCanvasElement;
  private readonly img: ImageData;
  /** Top layer at every world pixel (GRASS..WATER); water pixels are also the collision mask. */
  private readonly top: Uint8Array;
  /** Per pixel: the ground under any wall there (what a wall's top shows). */
  private readonly under: Uint8Array;
  /** Per pixel: what shows there (a wall's top shows the ground under it; its face shows the wall). */
  private readonly surf: Uint8Array;
  /** Per pixel: how many wall pixels lie straight above (counted up to ROCK_TOP + FACE_DEPTH). */
  private readonly above: Uint8Array;
  /** Map tiles (32px) that are entirely open water: drawn with the animated water frames. */
  private readonly waterTiles = new Set<number>();
  private waterDebug: HTMLCanvasElement | null = null;

  /** rows: the layout's own grid (the editor changes it, then calls repaint). */
  constructor(private readonly rows: string[], assets: Assets) {
    this.h = rows.length;
    this.w = rows[0].length;
    rows.forEach((r, i) => {
      if (r.length !== this.w) throw new Error(`Map row ${i} is ${r.length} wide, expected ${this.w}`);
    });
    this.kit = kitFor(assets);
    this.top = new Uint8Array(this.pixelW * this.pixelH);
    this.under = new Uint8Array(this.pixelW * this.pixelH);
    this.surf = new Uint8Array(this.pixelW * this.pixelH);
    this.above = new Uint8Array(this.pixelW * this.pixelH);
    this.img = new ImageData(this.pixelW, this.pixelH);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.pixelW;
    this.canvas.height = this.pixelH;
    this.update(0, 0, this.pixelW, this.pixelH);
  }

  get pixelW(): number {
    return this.w * CELL;
  }

  get pixelH(): number {
    return this.h * CELL;
  }

  /** Redraw the area around fine cell (i, j) after it was painted. */
  repaint(i: number, j: number): void {
    this.update((i - 2) * CELL, (j - 2) * CELL, 5 * CELL, 5 * CELL);
  }

  /** Recompute layers for an area (plus the margin edge colours look at), then colour and show it. */
  private update(x: number, y: number, w: number, h: number): void {
    const X0 = Math.max(0, x - 2);
    const Y0 = Math.max(0, y - ROCK_TOP - FACE_DEPTH - 3); // edge colours, wall tops and faces look this far up
    const X1 = Math.min(this.pixelW, x + w + 2);
    const Y1 = Math.min(this.pixelH, y + h + 2);
    const W = this.pixelW;
    // the ground under a wall cell is the ground painted just above the wall (so a wall's top runs on from
    // the ground above it: dirt above, a dirt top), shaped like any other ground
    const groundAt = (i: number, j: number): string => {
      let k = j;
      while (k >= 0 && WALL_CHS.has(this.rows[k][i])) k--;
      return k >= 0 && this.rows[k][i] !== '-' ? this.rows[k][i] : '.'; // (nothing above: grass on top)
    };
    const tests = LAYERS.map((l) => ({
      ...l,
      is: isWall(l.layer) || l.layer === VOID ? (i: number, j: number) => this.rows[j][i] === l.ch : (i: number, j: number) => groundAt(i, j) === l.ch,
    }));
    for (let py = Y0; py < Y1; py++) {
      for (let px = X0; px < X1; px++) {
        let t = GRASS;
        let u = GRASS;
        for (const l of tests) {
          // a bridge deck is sawn planks: whole cells, square-ended; the rest are smooth shapes
          if (l.layer === DECK ? !l.is(Math.floor(px / CELL), Math.floor(py / CELL)) : !inside(l.is, this.w, this.h, px, py, l.wobble)) continue;
          t = l.layer;
          if (!isWall(l.layer)) u = l.layer;
        }
        this.top[py * W + px] = t;
        this.under[py * W + px] = u;
      }
    }
    for (let py = Y0; py < Y1; py++) {
      for (let px = X0; px < X1; px++) {
        const i = py * W + px;
        let n = 0;
        while (n < ROCK_TOP + FACE_DEPTH && py - n - 1 >= 0 && isWall(this.top[i - (n + 1) * W])) n++;
        this.above[i] = n;
        this.surf[i] = isWall(this.top[i]) && n < ROCK_TOP ? this.under[i] : this.top[i];
      }
    }
    const cx0 = Math.max(0, x);
    const cy0 = Math.max(0, y);
    const cx1 = Math.min(this.pixelW, x + w);
    const cy1 = Math.min(this.pixelH, y + h);
    this.colour(cx0, cy0, cx1, cy1);
    this.canvas.getContext('2d')!.putImageData(this.img, 0, 0, cx0, cy0, cx1 - cx0, cy1 - cy0);
    // which whole tiles in the area are open water (animated)
    for (let ty = Math.floor(cy0 / TILE); ty < Math.ceil(cy1 / TILE); ty++) {
      for (let tx = Math.floor(cx0 / TILE); tx < Math.ceil(cx1 / TILE); tx++) {
        let all = true;
        for (let py = ty * TILE; py < ty * TILE + TILE && all; py++) {
          for (let px = tx * TILE; px < tx * TILE + TILE; px++) {
            if (px >= this.pixelW || py >= this.pixelH || this.top[py * W + px] !== WATER) {
              all = false;
              break;
            }
          }
        }
        const key = ty * 10000 + tx;
        if (all) this.waterTiles.add(key);
        else this.waterTiles.delete(key);
      }
    }
    this.waterDebug = null;
  }

  /** Colour pixels: base texture of the top layer, plus the edge colours where layers meet. */
  private colour(x0: number, y0: number, x1: number, y1: number): void {
    const W = this.pixelW;
    const H = this.pixelH;
    const { top, kit } = this;
    const out = this.img.data;
    const e = kit.edges;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * W + x;
        if (top[i] === VOID) {
          out[i * 4 + 3] = 0; // nothing here (yet): the dark beyond shows
          continue;
        }
        // off the map a pixel continues as itself, so no edges are drawn along the map border
        const raw = (px: number, py: number) => (px < 0 || py < 0 || px >= W || py >= H ? top[i] : top[py * W + px]);
        // what shows at a pixel: a wall's top is the ground under it, its face is the wall
        const surf = this.surf;
        const at = (px: number, py: number) => (px < 0 || py < 0 || px >= W || py >= H ? surf[i] : surf[py * W + px]);
        const here = surf[i];
        const up = at(x, y - 1);
        const down = at(x, y + 1);
        const left = at(x - 1, y);
        const right = at(x + 1, y);
        const tx = x >> 5;
        const ty = y >> 5;
        const v = hash2(tx, ty) % kit.bases.grass.length;
        const pv = hash2(tx + 3, ty + 11) % kit.bases.cobble.length;
        let src: ImageData | null = null;
        let col: [number, number, number] | null = null;
        // the ground just below a wall is in its shade (an earth wall's shadow reaches further, and fades)
        let shadeK = 1;
        if (!isWall(raw(x, y))) {
          // (a wall's own top isn't in its shade: only the ground below it)
          for (let d = 1; d <= CLIFF_SHADOW; d++) {
            const t = raw(x, y - d);
            if (!isWall(t)) continue;
            shadeK = t === CLIFF ? 0.55 + (0.4 * (d - 1)) / CLIFF_SHADOW : d <= 3 ? SHADE : 1;
            break;
          }
        }
        if (here === CLIFF) {
          const c = this.cliffPixel(x, y, i);
          if (c) {
            const o = i * 4;
            out[o] = c[0];
            out[o + 1] = c[1];
            out[o + 2] = c[2];
            out[o + 3] = 255;
            continue;
          }
          // a rounded-off corner: the ground there shows
        }
        if (here === CLIFF) {
          src = this.under[i] === DIRT ? kit.bases.dirt[v] : kit.bases.grass[v]; // the ground at a rounded corner
        } else if (isWall(here)) {
          // the face: outlined at its sides and foot (its top runs on from the ground above, unedged), with
          // a dark ledge where the top drops away into it
          src = here === ROCK ? kit.bases.cliffFace : kit.bases.cliffEarth;
          const edge = here === ROCK ? e.rock_outline : e.bank;
          if (!isWall(raw(x - 1, y)) || !isWall(raw(x + 1, y)) || !isWall(raw(x, y + 1))) col = edge;
          else if (this.above[i] === ROCK_TOP) col = here === ROCK ? e.rock_ledge : e.dirt_lip;
        } else if (here === WATER) {
          src = kit.bases.water[v];
          if (up === DECK) col = e.deck_edge; // a bridge's edge, and its shadow on the water below
          else if (at(x, y - 2) === DECK || at(x, y - 3) === DECK) shadeK *= 0.6;
          else if (up !== WATER) col = e.foam;
          else if (left !== WATER || right !== WATER || at(x, y - 2) !== WATER) col = e.shallows;
        } else if (here === DECK) {
          const c = this.deckPixel(x, y);
          const o = i * 4;
          out[o] = c[0] * shadeK;
          out[o + 1] = c[1] * shadeK;
          out[o + 2] = c[2] * shadeK;
          out[o + 3] = 255;
          continue;
        } else if (down === WATER) col = e.bank;
        else if (at(x, y + 2) === WATER) col = e.bank_low;
        else if (here === PAVERS) {
          src = kit.bases.pavers[pv];
          if (up < PAVERS || down < PAVERS || left < PAVERS || right < PAVERS) col = e.pavers_kerb;
        } else if (here === COBBLE) {
          src = kit.bases.cobble[pv];
          if (up < COBBLE || down < COBBLE || left < COBBLE || right < COBBLE) col = e.cobble_kerb;
        } else if (here === FARM) {
          src = kit.bases.farm;
          if (up < FARM || down < FARM || left < FARM || right < FARM) col = e.dirt_lip;
        } else if (here === DIRT) {
          src = kit.bases.dirt[v];
          if (up === GRASS) col = e.dirt_lip;
        } else {
          src = hash2(tx + 7, ty + 3) % 19 === 0 ? kit.bases.flowers : kit.bases.grass[v];
          const near = (t: number) => t !== GRASS && t !== WATER;
          // (no fringe along an earth wall's top: the grass runs on over its edge as the lip)
          if ((near(down) && down !== CLIFF) || near(left) || near(right)) col = e.grass_fringe;
        }
        const o = i * 4;
        const k = shadeK;
        if (col) {
          out[o] = col[0] * k;
          out[o + 1] = col[1] * k;
          out[o + 2] = col[2] * k;
        } else {
          const t = (((y & 31) * TILE) + (x & 31)) * 4;
          out[o] = src!.data[t] * k;
          out[o + 1] = src!.data[t + 1] * k;
          out[o + 2] = src!.data[t + 2] * k;
        }
        out[o + 3] = 255;
      }
    }
  }

  /** Whether the bridge deck painted at fine cell (i, j) runs north-south (its longer run), not east-west. */
  private deckRunsNS(i: number, j: number): boolean {
    const deck = (a: number, b: number) => a >= 0 && b >= 0 && a < this.w && b < this.h && this.rows[b][a] === 'b';
    const run = (di: number, dj: number) => {
      let n = 0;
      while (n < 64 && deck(i + di * (n + 1), j + dj * (n + 1))) n++;
      return n;
    };
    return run(0, -1) + run(0, 1) > run(-1, 0) + run(1, 0);
  }

  /**
   * A bridge deck pixel: its planks run across the way it goes (the texture is boards for a north-south
   * bridge, turned for an east-west one), with a rail four pixels wide along each side over water:
   * outlined, lit along its top, shading the deck inside it, with a post every tile.
   */
  private deckPixel(x: number, y: number): [number, number, number] {
    const e = this.kit.edges;
    const ns = this.deckRunsNS(Math.floor(x / CELL), Math.floor(y / CELL));
    // how far the deck goes on toward one side (up to 4 pixels), if the painted cell past its side is water
    // (whole cells, so a rail runs straight and unbroken along the water, and stops where the bank begins)
    const cell = (i: number, j: number) => (i >= 0 && j >= 0 && i < this.w && j < this.h ? this.rows[j][i] : '-');
    const side = (dx: number, dy: number) => {
      let i = Math.floor(x / CELL);
      let j = Math.floor(y / CELL);
      while (cell(i + dx, j + dy) === 'b') {
        i += dx;
        j += dy;
      }
      if (cell(i + dx, j + dy) !== 'w') return -1;
      const n = dx < 0 ? x - i * CELL : dx > 0 ? (i + 1) * CELL - 1 - x : dy < 0 ? y - j * CELL : (j + 1) * CELL - 1 - y;
      return n < 4 ? n : -1;
    };
    // the near (north or west) rail is lit on its outer half; the far (south or east) one shows its shaded face
    const near = ns ? side(-1, 0) : side(0, -1);
    const far = ns ? side(1, 0) : side(0, 1);
    const post = ((ns ? y : x) & 15) < 2;
    if (near >= 0) return near === 0 ? e.deck_outline : post && near < 3 ? e.deck_rail_dark : [e.deck_outline, e.deck_rail_light, e.deck_rail, e.deck_rail_dark][near];
    if (far >= 0) return far === 0 ? e.deck_outline : post && far < 3 ? e.deck_rail_dark : [e.deck_outline, e.deck_rail_dark, e.deck_rail, e.deck_rail_light][far];
    const d = this.kit.bases.deck.data;
    const t = (ns ? ((y & 31) * TILE) + (x & 31) : ((x & 31) * TILE) + (y & 31)) * 4;
    return [d[t], d[t + 1], d[t + 2]];
  }

  /**
   * An earth wall's face pixel, or null where its bottom corners are rounded off. Its top rows show the
   * lip of the ground above hanging over (grass in a ragged fringe, or dirt), with a dark line under it;
   * then the earth, darker toward the foot, lit along its left side, shaded along its right, outlined.
   */
  private cliffPixel(x: number, y: number, i: number): [number, number, number] | null {
    const W = this.pixelW;
    const { kit, top } = this;
    const e = kit.edges;
    const wall = (px: number, py: number) => px >= 0 && py >= 0 && px < W && py < this.pixelH && top[py * W + px] >= ROCK;
    const run = (dx: number, dy: number, max: number) => {
      let n = 0;
      while (n < max && wall(x + dx * (n + 1), y + dy * (n + 1))) n++;
      return n;
    };
    const left = run(-1, 0, 3);
    const right = run(1, 0, 3);
    const foot = run(0, 1, 3);
    // rounded bottom corners
    if (foot === 0 && (left === 0 || right === 0)) return null;
    if (left === 0 || right === 0 || foot === 0) return e.wall_outline;
    const row = this.above[i] - ROCK_TOP; // rows into the face
    const tex = (img: ImageData): [number, number, number] => {
      const t = (((y & 31) * TILE) + (x & 31)) * 4;
      return [img.data[t], img.data[t + 1], img.data[t + 2]];
    };
    // the lip: the ground on top (just above the face) hangs over it
    const topGround = this.surf[(y - row - 1) * W + x];
    const grassy = topGround === GRASS;
    const hang = grassy ? 2 + (hash2(x >> 1, 7) % 4) : 1 + (hash2(x >> 2, 9) % 2);
    if (row < hang - 1) return tex(grassy ? kit.bases.grass[hash2(x >> 5, (y - row) >> 5) % kit.bases.grass.length] : kit.bases.dirt[0]);
    if (row === hang - 1) return grassy ? e.wall_grass_lip : e.wall_dirt_lip;
    if (row === hang) return e.wall_under_lip;
    // the earth: darker toward the foot, and toward its very bottom
    let k = 1 - (Math.min(row, FACE_DEPTH) / FACE_DEPTH) * 0.22;
    if (foot <= 2) k *= 0.8;
    if (right <= 2) k *= 0.82; // the shaded side
    if (left === 1) return e.wall_light; // the lit side
    const c = tex(kit.bases.cliffWall);
    return [c[0] * k, c[1] * k, c[2] * k];
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    r.image(this.canvas, -camX, -camY);
    for (const key of this.waterTiles) {
      const x = key % 10000;
      const y = Math.floor(key / 10000);
      const sx = x * TILE - camX;
      const sy = y * TILE - camY;
      if (sx < -TILE || sy < -TILE || sx > r.viewW || sy > r.viewH) continue;
      r.sprite(loopFrame(WATER_FRAMES, time, 3, (x + y) % 4), sx, sy);
    }
  }

  /** True if a world-space rectangle touches any water, wall or unbuilt pixel or leaves the map. */
  blocks(rect: Rect): boolean {
    if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > this.pixelW || rect.y + rect.h > this.pixelH) return true;
    const x0 = Math.floor(rect.x);
    const x1 = Math.ceil(rect.x + rect.w) - 1;
    const y0 = Math.floor(rect.y);
    const y1 = Math.ceil(rect.y + rect.h) - 1;
    for (let y = y0; y <= y1; y++) {
      const row = y * this.pixelW;
      for (let x = x0; x <= x1; x++) if (this.top[row + x] === WATER || this.top[row + x] >= ROCK) return true; // water, walls, nothing
    }
    return false;
  }

  /** How fast you walk on the ground at a world pixel (1 = dirt). */
  speedAt(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.pixelW || y >= this.pixelH) return 1;
    return SPEED[this.top[Math.floor(y) * this.pixelW + Math.floor(x)]];
  }

  /** Debug view (F3): water collision shaded over the map. */
  drawDebug(r: Renderer, camX: number, camY: number): void {
    if (!this.waterDebug) {
      const c = document.createElement('canvas');
      c.width = this.pixelW;
      c.height = this.pixelH;
      const ctx = c.getContext('2d')!;
      const img = ctx.createImageData(this.pixelW, this.pixelH);
      for (let i = 0; i < this.top.length; i++) {
        if (this.top[i] !== WATER) continue;
        img.data.set([95, 205, 228, 110], i * 4);
      }
      ctx.putImageData(img, 0, 0);
      this.waterDebug = c;
    }
    r.image(this.waterDebug, -camX, -camY);
  }
}
