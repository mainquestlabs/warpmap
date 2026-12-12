// Place categories and mission types. Colors match the badges drawn on the map (web/map.html).

export const CATS = {
  super:    { name: 'Supermarket', plural: 'Supermarkets', icon: 'cart.fill', c: ['#5aa6ff', '#1d67d6'] },
  grocery:  { name: 'Grocery', plural: 'Groceries', icon: 'basket.fill', c: ['#4ad883', '#148f45'] },
  food:     { name: 'Food', plural: 'Food', icon: 'fork.knife', c: ['#ffb259', '#e8740f'] },
  cafe:     { name: 'Café', plural: 'Cafés', icon: 'cup.and.saucer.fill', c: ['#d29a6b', '#8f5426'] },
  fuel:     { name: 'Gas station', plural: 'Gas', icon: 'fuelpump.fill', c: ['#ff7b6b', '#d4312a'] },
  pharmacy: { name: 'Pharmacy', plural: 'Pharmacy', icon: 'pills.fill', c: ['#55e4d3', '#0f988b'] },
  bar:      { name: 'Bar', plural: 'Bars', icon: 'wineglass.fill', c: ['#c48dff', '#7f3fdc'] },
  clothes:  { name: 'Clothes', plural: 'Clothes', icon: 'tshirt.fill', c: ['#ff92c9', '#de3d8d'] },
  barber:   { name: 'Barber', plural: 'Barbers', icon: 'scissors', c: ['#a0a9ff', '#5560e3'] },
  bank:     { name: 'Bank', plural: 'Banks', icon: 'dollarsign', c: ['#67d996', '#1e8a4b'] },
  gym:      { name: 'Gym', plural: 'Gyms', icon: 'dumbbell.fill', c: ['#ffc061', '#db7400'] },
  hospital: { name: 'Hospital', plural: 'Hospitals', icon: 'cross.fill', c: ['#ff6b7d', '#cf1f3c'] },
  pin:      { name: 'Saved pin', plural: 'Pins', icon: 'star.fill', c: ['#ffd75e', '#e39a06'] },
  mission:  { name: 'Mission', plural: 'Missions', icon: 'flag.fill', c: ['#ff7cc0', '#e8288a'] },
  place:    { name: 'Place', plural: 'Places', icon: 'mappin', c: ['#ff6b81', '#dc1d3c'] },
};
export const PLACE_CATS = ['super', 'grocery', 'food', 'cafe', 'fuel', 'pharmacy', 'bar', 'clothes', 'barber', 'bank', 'gym', 'hospital'];
export const SHOP_CATS = ['super', 'grocery'];
export const cat = k => CATS[k] || CATS.place;

// mission types: each gets its own color on the map
export const MISSION_TYPES = {
  shop:   { name: 'Shopping', icon: 'cart.fill', c: ['#ffd75e', '#e39a06'] },
  errand: { name: 'Errand', icon: 'checklist', c: ['#5aa6ff', '#1d67d6'] },
  work:   { name: 'Work', icon: 'briefcase.fill', c: ['#c48dff', '#7f3fdc'] },
  fun:    { name: 'Fun', icon: 'sparkles', c: ['#4ad883', '#148f45'] },
  other:  { name: 'Other', icon: 'flag.fill', c: ['#ff7cc0', '#e8288a'] },
};
export const missionType = m => MISSION_TYPES[m?.type] || (m?.grocery ? MISSION_TYPES.shop : MISSION_TYPES.other);
export const missionTypeKey = m => (MISSION_TYPES[m?.type] ? m.type : m?.grocery ? 'shop' : 'other');
