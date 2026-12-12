// Current weather for the HUD, from Open-Meteo (free, no key).

export async function fetchWeather([lon, lat], units, signal) {
  const unit = units === 'km' ? 'celsius' : 'fahrenheit';
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,weather_code,is_day&temperature_unit=${unit}`,
    { signal },
  );
  const j = await res.json();
  const cur = j.current;
  if (!cur) throw new Error('no weather');
  return { temp: Math.round(cur.temperature_2m), code: cur.weather_code, day: cur.is_day === 1 };
}

// WMO weather code -> SF Symbol
export function weatherIcon(code, day) {
  if (code === 0) return day ? 'sun.max.fill' : 'moon.stars.fill';
  if (code <= 2) return day ? 'cloud.sun.fill' : 'cloud.moon.fill';
  if (code === 3) return 'cloud.fill';
  if (code === 45 || code === 48) return 'cloud.fog.fill';
  if (code >= 51 && code <= 57) return 'cloud.drizzle.fill';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'cloud.rain.fill';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'cloud.snow.fill';
  if (code >= 95) return 'cloud.bolt.rain.fill';
  return 'cloud.fill';
}
