import { Platform } from 'react-native';
// Place search via Photon (OpenStreetMap data, free, no key), biased toward where you are.

const NICE = {
  supermarket: 'Supermarket', convenience: 'Convenience store', greengrocer: 'Greengrocer', bakery: 'Bakery',
  restaurant: 'Restaurant', cafe: 'Café', fast_food: 'Fast food', bar: 'Bar', pub: 'Pub', fuel: 'Gas station',
  pharmacy: 'Pharmacy', hospital: 'Hospital', school: 'School', park: 'Park', parking: 'Parking', bank: 'Bank',
  atm: 'ATM', hotel: 'Hotel', gym: 'Gym', fitness_centre: 'Gym', mall: 'Mall', clothes: 'Clothing',
};
const titleCase = s => (s || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export async function searchPlaces(query, near, signal) {
  const q = query.trim();
  if (!q) return [];
  const bias = near ? `&lat=${near[1]}&lon=${near[0]}` : '';
  const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=12${bias}`, {
    headers: Platform.OS === 'web' ? undefined : { 'User-Agent': 'Warpmap/1.0 (map app)' },
    signal,
  });
  const json = await res.json();
  return (json.features || []).map(f => {
    const p = f.properties || {};
    const [lon, lat] = f.geometry.coordinates;
    const street = p.street ? `${p.street}${p.housenumber ? ' ' + p.housenumber : ''}` : '';
    const label = p.name || street || p.city || p.state || 'Place';
    return {
      id: `ph-${p.osm_type}${p.osm_id}`,
      kind: 'place',
      label,
      category: NICE[p.osm_value] || (p.osm_key === 'place' ? titleCase(p.osm_value) : titleCase(p.osm_value)),
      sub: [p.name ? street : '', p.district || p.city, p.city ? '' : p.state].filter(Boolean).join(', '),
      lon,
      lat,
    };
  });
}
