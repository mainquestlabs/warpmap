// Quick drive-time lookup for place cards (same free OSRM server the map uses).
const cache = new Map();

export async function driveTime(from, to, signal) {
  const key = `${from[0].toFixed(3)},${from[1].toFixed(3)};${to[0].toFixed(5)},${to[1].toFixed(5)}`;
  if (cache.has(key)) return cache.get(key);
  const res = await fetch(
    `https://router.project-osrm.org/route/v1/driving/${from[0]},${from[1]};${to[0]},${to[1]}?overview=false`,
    { signal },
  );
  const j = await res.json();
  if (j.code !== 'Ok') throw new Error(j.code);
  const out = { duration: j.routes[0].duration, distance: j.routes[0].distance };
  cache.set(key, out);
  return out;
}
