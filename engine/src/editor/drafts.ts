/**
 * Drafts: every map changed in the editor and not yet saved is kept in the browser (localStorage) as
 * you work, so a new map you've made and named is still there after you go on to another map, reload
 * the page or come back another day, until it's saved (or exported and saved). Opening the game puts
 * them back over the maps it shipped with, still marked unsaved.
 */
import { checkLayout, type Layout } from '../world/layout';

const KEY = 'hearthwick.editor.drafts.v2'; // v2: spawns are all the maps' own (drafts from before are dropped)

interface Stored { maps: Layout[]; renamedFrom: string[] }

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // storage refused (private mode, a sandboxed frame): drafts just aren't kept
  }
}

/** Put the kept drafts back into `layouts` (marking them unsaved); returns their ids. */
export function restoreDrafts(layouts: Map<string, Layout>, unsaved: Set<string>, renamedFrom: Set<string>): string[] {
  let data: Stored | null = null;
  try {
    data = JSON.parse(store()?.getItem(KEY) ?? 'null') as Stored | null;
  } catch {
    return [];
  }
  if (!data) return [];
  const out: string[] = [];
  for (const l of data.maps ?? []) {
    try {
      checkLayout(l, `draft ${l.id}`);
    } catch (err) {
      console.warn(`Dropped a draft that no longer fits the map format: ${(err as Error).message}`);
      continue;
    }
    layouts.set(l.id, l);
    unsaved.add(l.id);
    out.push(l.id);
  }
  for (const old of data.renamedFrom ?? []) {
    if (layouts.has(old) && !out.includes(old)) layouts.delete(old); // renamed in a draft: the old name's gone
    renamedFrom.add(old);
  }
  return out;
}

/** Keep the unsaved maps (or forget them all once everything's saved). Returns what was written. */
export function keepDrafts(layouts: Map<string, Layout>, unsaved: Set<string>, renamedFrom: Set<string>, last: string): string {
  const s = store();
  if (!s) return last;
  const maps = [...unsaved].map((id) => layouts.get(id)).filter((l): l is Layout => !!l);
  const text = maps.length || renamedFrom.size ? JSON.stringify({ maps, renamedFrom: [...renamedFrom] }) : '';
  if (text === last) return last;
  try {
    if (text) s.setItem(KEY, text);
    else s.removeItem(KEY);
  } catch {
    return last; // full: keep trying, later edits may fit
  }
  return text;
}
