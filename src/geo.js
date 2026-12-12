const R = 6371000;
const rad = d => (d * Math.PI) / 180;

// meters between two [lon, lat] points
export function distance(a, b) {
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(m, units = 'mi') {
  if (m == null || Number.isNaN(m)) return '';
  if (units === 'km') {
    if (m < 950) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
    const km = m / 1000;
    return `${km.toFixed(km < 10 ? 1 : 0)} km`;
  }
  const mi = m / 1609.344;
  if (mi < 0.1) return `${Math.max(10, Math.round((m * 3.281) / 10) * 10)} ft`;
  return `${mi.toFixed(mi < 10 ? 1 : 0)} mi`;
}

export function formatDuration(sec) {
  const min = Math.max(1, Math.round(sec / 60));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} hr${min % 60 ? ` ${min % 60} min` : ''}`;
}

export function arrivalClock(sec) {
  return new Date(Date.now() + sec * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function nearest(items, here) {
  let best = null;
  let bestD = Infinity;
  for (const it of items) {
    const d = distance(here, [it.lon, it.lat]);
    if (d < bestD) { bestD = d; best = it; }
  }
  return best;
}
