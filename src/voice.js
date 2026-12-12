// Spoken turn-by-turn directions.
import * as Speech from 'expo-speech';

export function say(text) {
  try {
    Speech.stop();
    Speech.speak(text, { rate: 1.0, pitch: 1.0 });
  } catch {}
}

export function hush() {
  try { Speech.stop(); } catch {}
}

const roundTo = (v, step) => Math.max(step, Math.round(v / step) * step);

export function spokenDistance(m, units) {
  if (units === 'km') {
    if (m < 950) return `${roundTo(m, m < 200 ? 10 : 50)} meters`;
    const km = m / 1000;
    return `${km < 10 ? km.toFixed(1).replace(/\.0$/, '') : Math.round(km)} kilometers`;
  }
  const ft = m * 3.281;
  if (ft < 1000) return `${roundTo(ft, ft < 300 ? 50 : 100)} feet`;
  const mi = m / 1609.344;
  if (mi < 0.35) return 'a quarter mile';
  if (mi < 0.65) return 'half a mile';
  return `${mi < 10 ? mi.toFixed(1).replace(/\.0$/, '') : Math.round(mi)} miles`;
}

export const lowerFirst = s => (s ? s[0].toLowerCase() + s.slice(1) : s);
