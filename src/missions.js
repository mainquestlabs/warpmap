// Missions: your own (made in the app) and ones copied from Reminders.
//
// The "Warpmap Missions" Shortcut copies one reminder per line:  Title | Notes
// A plain list with one title per line works too.
// Point a reminder somewhere by writing "@ place" in its title or notes:
//   "Buy milk @ Lidl"        -> the nearest store called Lidl
//   notes "@ 12 Main St"     -> that address
// Shopping reminders with no place go to the nearest supermarket.

import { nearest } from './geo';

const GROCERY = /\b(grocer(y|ies)|supermarket|food|milk|eggs?|bread|butter|cheese|yog(h)?urt|fruit|veg(etables|gies)?|apples?|bananas?|tomato(es)?|potato(es)?|onions?|chicken|meat|fish|rice|pasta|cereal|snacks?|coffee|tea|juice|water|soda|beer|wine|flour|sugar|salt|oil|shopping|buy|pick up)\b/i;

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function splitPlace(text) {
  const m = text.match(/(?:^|\s)@\s*(.+)$/);
  return m ? { rest: text.slice(0, m.index).trim(), place: m[1].trim() } : { rest: text.trim(), place: null };
}

export const looksLikeShopping = text => GROCERY.test(text || '');

export function parseReminders(text) {
  const seen = new Set();
  return (text || '')
    .split(/\r?\n/)
    .map(line => line.replace(/^[\s\-•*\[\]✓✔]+/, '').trim())
    .filter(Boolean)
    .map(line => {
      const [rawTitle, ...rest] = line.split('|');
      const notesRaw = rest.join('|').trim();
      const t = splitPlace(rawTitle);
      const n = splitPlace(notesRaw);
      const title = t.rest || rawTitle.trim();
      const grocery = GROCERY.test(title) || GROCERY.test(n.rest);
      return {
        id: 'm-' + hash(title.toLowerCase()),
        title,
        notes: n.rest,
        place: t.place || n.place,
        grocery,
        type: grocery ? 'shop' : 'errand',
        source: 'reminders',
      };
    })
    .filter(m => m.title && !seen.has(m.id) && seen.add(m.id));
}

// Your own missions always stay. Synced ones follow the Reminders list,
// keeping what we already know about them (spot, done, type you picked).
export function mergeMissions(old, fresh) {
  const custom = old.filter(m => m.source === 'custom');
  const byId = Object.fromEntries(old.map(m => [m.id, m]));
  return [
    ...custom,
    ...fresh.map(m => ({ ...m, spot: byId[m.id]?.spot || null, done: byId[m.id]?.done || false, type: byId[m.id]?.type || m.type })),
  ];
}

export function newMission({ title, type, spot = null, place = null }) {
  return {
    id: 'm-c' + Date.now().toString(36),
    title: title.trim(),
    notes: '',
    place,
    grocery: type === 'shop',
    type,
    spot,
    done: false,
    source: 'custom',
    createdAt: Date.now(),
  };
}

export const looksLikeAddress = place => !!place && /\d/.test(place);

// Where does this mission happen right now? -> { lon, lat, label, how } or null
// `shops` are nearby supermarkets/groceries (from the map).
export function locateMission(m, shops, here) {
  if (m.spot) return { lon: m.spot.lon, lat: m.spot.lat, label: m.spot.label, how: m.spot.how || 'spot' };
  if (!here) return null;
  if (m.place && !looksLikeAddress(m.place)) {
    const want = m.place.toLowerCase();
    const named = shops.filter(s => s.label.toLowerCase().includes(want));
    const best = nearest(named, here);
    if (best) return { lon: best.lon, lat: best.lat, label: best.label, how: 'store' };
    return null;
  }
  if ((m.grocery || m.type === 'shop') && shops.length) {
    const supers = shops.filter(s => s.kind === 'super');
    const best = nearest(supers.length ? supers : shops, here);
    return { lon: best.lon, lat: best.lat, label: best.label, how: 'nearest' };
  }
  return null;
}
