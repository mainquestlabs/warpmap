import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Keyboard, Linking, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';
import * as Clipboard from 'expo-clipboard';
import * as ScreenOrientation from 'expo-screen-orientation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import MapWeb from './src/components/MapWeb';
import Splash from './src/components/Splash';
import StudioIntro from './src/components/StudioIntro';
import TripSummary from './src/components/TripSummary';
import TopBar from './src/components/TopBar';
import CarScreen, { CAR_BEZEL, CAR_DOCK, CAR_PANEL } from './src/components/CarScreen';
import { NavBar, SpeedBubble, StreetLabel, TurnCard } from './src/components/NavHUD';
import {
  HelpCard, LocationCard, MissionEditor, MissionsCard, PinsCard, PlaceCard, PlacesCard, RouteCard, SettingsCard,
} from './src/components/Cards';
import { C, Icon, PINK, Panel, PressScale, Presence, RoundButton, SUNSET, haptic, themed, setScheme, BLUE, SwapIcon, Appear } from './src/ui';
import { SHOP_CATS, cat, missionType, missionTypeKey } from './src/cats';
import { distance, nearest } from './src/geo';
import { searchPlaces } from './src/search';
import { driveTime } from './src/eta';
import { fetchWeather } from './src/weather';
import { hush, lowerFirst, say, spokenDistance } from './src/voice';
import { locateMission, looksLikeAddress, mergeMissions, newMission, parseReminders } from './src/missions';

const DEFAULT_CENTER = [-80.134, 25.774]; // Miami Beach: used for demos when location is off
const NATIVE = Platform.OS !== 'web';
const DEFAULT_PREFS = { themePref: 'auto', units: 'mi', tilt: true, buildings: true, saver: false, voice: true, demoSpeed: 15 };
const hourTheme = () => { const h = new Date().getHours(); return h >= 19 || h < 6 ? 'night' : 'day'; };
const clockNow = () => { const d = new Date(); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
const slim = ({ id, kind, lon, lat, label, mtype }) => ({ id, kind, lon, lat, label, mtype });
const colorOf = item => (item.kind === 'mission' ? missionType(item).c[0] : cat(item.kind).c[0]);

export default function App() {
  return (
    <SafeAreaProvider>
      <Warpmap />
    </SafeAreaProvider>
  );
}

// keeps the last non-empty key so <Presence> can animate the last card out
function useStickyKey(key) {
  const [last, setLast] = useState(key || 'none');
  if (key && key !== last) setLast(key);
  return key || last;
}

function Warpmap() {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const web = useRef(null);
  const ready = useRef(false);
  const lastFix = useRef(null);
  const lastCompass = useRef({ t: 0, v: -999 });
  const rotatedRef = useRef(false);
  const spoken = useRef({ id: null });
  const weatherAt = useRef(null);
  const [bearingAnim] = useState(() => new Animated.Value(0));
  const [sideY] = useState(() => new Animated.Value(0));

  // ---------- preferences ----------
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const setPref = useCallback((k, v) => setPrefs(p => ({ ...p, [k]: v })), []);
  const [, setTick] = useState(0);
  const theme = prefs.themePref === 'auto' ? hourTheme() : prefs.themePref;
  setScheme(theme === 'night'); // light glass by day, dark at night (cheap, no-op when unchanged)
  const clock = clockNow();

  // ---------- world ----------
  const [mapReady, setMapReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [locTry, setLocTry] = useState(0); // bumping it asks for location again // Main Quest Labs intro plays first
  const [here, setHere] = useState(null);
  const [locStatus, setLocStatus] = useState('asking');
  const [pois, setPois] = useState([]);              // places from the map tiles (shops, food, gas…)
  const [pins, setPins] = useState([]);
  const [missions, setMissions] = useState([]);
  const [recents, setRecents] = useState([]);
  const [weather, setWeather] = useState(null);
  const [where, setWhere] = useState({ street: '', area: '' });
  const [loaded, setLoaded] = useState(false);
  const origin = here || (locStatus === 'denied' ? DEFAULT_CENTER : null);

  // ---------- screen ----------
  const [tab, setTab] = useState('map');              // map | missions | places | pins | settings | help
  const [placeCat, setPlaceCat] = useState(null);
  const [editor, setEditor] = useState(null);         // mission draft being edited
  const [phase, setPhase] = useState('browse');       // browse | preview | nav
  const [selected, setSelected] = useState(null);
  const [eta, setEta] = useState(null);
  const [route, setRoute] = useState(null);           // { dest, label, missionId }
  const [routeInfo, setRouteInfo] = useState(null);
  const [nav, setNav] = useState(null);
  const [demo, setDemo] = useState(false);
  const [overview, setOverview] = useState(false);
  const [following, setFollowing] = useState(true);
  const [rotated, setRotated] = useState(false);
  const [trip, setTrip] = useState(null);             // end-of-drive summary
  const [toast, setToast] = useState(null);
  const [placing, setPlacing] = useState(null);       // mission id waiting for a tap on the map
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState({ q: '', items: [] });
  const [topH, setTopH] = useState(150);
  const [bottomH, setBottomH] = useState(0);
  const [car, setCar] = useState(false);
  const [carSettled, setCarSettled] = useState(false); // gave the phone a moment to turn sideways

  const send = useCallback(msg => {
    if (!ready.current) return; // everything is re-sent as one snapshot when the map says it's ready
    web.current?.injectJavaScript(`window.blip&&window.blip.receive(${JSON.stringify(msg)});true;`);
  }, []);
  const notify = useCallback((text, icon = 'checkmark') => setToast({ key: Date.now(), text, icon }), []);

  // ---------- saved data ----------
  useEffect(() => {
    (async () => {
      try {
        const vals = Object.fromEntries(await AsyncStorage.multiGet(['blip.pins', 'blip.missions', 'blip.prefs', 'blip.recents', 'blip.pois']));
        if (vals['blip.pins']) setPins(JSON.parse(vals['blip.pins']));
        if (vals['blip.missions']) setMissions(JSON.parse(vals['blip.missions']));
        if (vals['blip.recents']) setRecents(JSON.parse(vals['blip.recents']));
        if (vals['blip.pois']) setPois(JSON.parse(vals['blip.pois']));
        if (vals['blip.prefs']) setPrefs(p => ({ ...p, ...JSON.parse(vals['blip.prefs']) }));
      } catch {} finally { setLoaded(true); }
    })();
  }, []);
  useEffect(() => { if (loaded) AsyncStorage.setItem('blip.pins', JSON.stringify(pins)); }, [pins, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem('blip.missions', JSON.stringify(missions)); }, [missions, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem('blip.recents', JSON.stringify(recents)); }, [recents, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem('blip.prefs', JSON.stringify(prefs)); }, [prefs, loaded]);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => AsyncStorage.setItem('blip.pois', JSON.stringify(pois)), 3000);
    return () => clearTimeout(t);
  }, [pois, loaded]);
  useEffect(() => { const t = setInterval(() => setTick(x => x + 1), 30000); return () => clearInterval(t); }, []);
  useEffect(() => { const t = setTimeout(() => setMapReady(true), 9000); return () => clearTimeout(t); }, []); // never get stuck on the splash
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); }, []);

  // ---------- GPS + compass ----------
  useEffect(() => {
    const subs = [];
    let alive = true;
    let best = null; // { acc, t } of the last reading we trusted
    const onFix = loc => {
      if (!alive) return;
      const { longitude: lon, latitude: lat, heading, speed, accuracy } = loc.coords;
      const acc = accuracy || 9999, now = Date.now();
      // browsers often hand out a rough guess (hundreds of meters off) between good readings: skip those
      // unless we haven't had a good one for a while
      if (best && acc > Math.max(80, best.acc * 3) && now - best.t < 20000) return;
      best = { acc, t: now };
      send({ type: 'location', lon, lat, heading, speed, accuracy: acc });
      const p = [lon, lat];
      if (!lastFix.current || distance(lastFix.current, p) > 25) { lastFix.current = p; setHere(p); }
    };
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!alive) return;
        if (status !== 'granted') { setLocStatus('denied'); return; }
        setLocStatus('on');
      } catch { if (alive) setLocStatus('denied'); return; }
      // a quick rough fix first so the map can open on you, then precise updates
      Location.getLastKnownPositionAsync().then(l => { if (l) onFix(l); }).catch(() => {});
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).then(onFix).catch(() => {});
      try {
        const sub = await Location.watchPositionAsync(
          { accuracy: Platform.OS === 'web' ? Location.Accuracy.High : Location.Accuracy.BestForNavigation, distanceInterval: 1 }, onFix);
        if (alive) subs.push(sub); else sub.remove();
      } catch {}
      // the compass is a bonus: computers and some browsers don't have one, and that's fine
      try {
        const sub = await Location.watchHeadingAsync(h => {
          const v = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          const now = Date.now(), lc = lastCompass.current;
          if (now - lc.t < 80 || Math.abs(((v - lc.v + 540) % 360) - 180) < 2) return;
          lastCompass.current = { t: now, v };
          send({ type: 'compass', heading: v });
        });
        if (alive) subs.push(sub); else sub.remove();
      } catch {}
    })();
    return () => { alive = false; subs.forEach(s => s.remove()); };
  }, [send, locTry]);
  useEffect(() => {
    if (locStatus === 'denied' && !lastFix.current) send({ type: 'location', lon: DEFAULT_CENTER[0], lat: DEFAULT_CENTER[1], fallback: true });
  }, [locStatus, send]);

  // ---------- weather (every 15 min, or after moving ~10 km) ----------
  const oLon = origin?.[0], oLat = origin?.[1];
  useEffect(() => {
    if (oLon == null) return;
    const ctrl = new AbortController();
    const load = () => {
      weatherAt.current = [oLon, oLat];
      fetchWeather([oLon, oLat], prefs.units, ctrl.signal).then(setWeather).catch(() => {});
    };
    if (!weatherAt.current || distance(weatherAt.current, [oLon, oLat]) > 10000) load();
    const t = setInterval(load, 15 * 60 * 1000);
    return () => { clearInterval(t); ctrl.abort(); };
  }, [oLon, oLat, prefs.units]);

  // ---------- places, missions ----------
  const shops = useMemo(() => pois.filter(p => SHOP_CATS.includes(p.kind)), [pois]);
  const located = useMemo(
    () => missions.filter(m => !m.done).map(m => ({ ...m, at: locateMission(m, shops, origin) })),
    [missions, shops, origin],
  );
  useEffect(() => {
    if (locStatus !== 'on') return;
    const todo = missions.filter(m => !m.spot && !m.geoTried && looksLikeAddress(m.place));
    if (!todo.length) return;
    (async () => {
      const upd = {};
      for (const m of todo) {
        try {
          const [g] = await Location.geocodeAsync(m.place);
          upd[m.id] = g ? { spot: { lon: g.longitude, lat: g.latitude, label: m.place, how: 'address' }, geoTried: true } : { geoTried: true };
        } catch { upd[m.id] = { geoTried: true }; }
      }
      setMissions(ms => ms.map(m => (upd[m.id] ? { ...m, ...upd[m.id] } : m)));
    })();
  }, [missions, locStatus]);

  const near = useMemo(() => (origin
    ? pois.map(p => ({ ...p, d: distance(origin, [p.lon, p.lat]) })).filter(p => p.d < 4000).sort((a, b) => a.d - b.d)
    : []), [pois, origin]);
  const counts = useMemo(() => near.reduce((acc, p) => { acc[p.kind] = (acc[p.kind] || 0) + 1; return acc; }, {}), [near]);

  // ---------- what's on the map (places come from the tiles; these are yours) ----------
  const blips = useMemo(() => {
    const out = [
      ...pins.map(p => slim({ ...p, kind: 'pin' })),
      ...located.filter(m => m.at).map(m => ({ id: m.id, kind: 'mission', mtype: missionTypeKey(m), lon: m.at.lon, lat: m.at.lat, label: m.title })),
    ];
    if (selected?.kind === 'place' && !out.some(b => b.id === selected.id)) out.push(slim(selected));
    return out;
  }, [pins, located, selected]);
  const blipsRef = useRef(blips);
  useEffect(() => { blipsRef.current = blips; }, [blips]);
  const findItem = useCallback(id => {
    const m = located.find(x => x.id === id);
    if (m && m.at) return { id: m.id, kind: 'mission', type: m.type, grocery: m.grocery, label: m.title, sub: m.at.label, lon: m.at.lon, lat: m.at.lat };
    const p = pins.find(x => x.id === id);
    if (p) return { ...p, kind: 'pin' };
    return selected?.id === id ? selected : null;
  }, [located, pins, selected]);

  // ---------- keep the map in sync ----------
  // if the phone won't turn sideways, draw the car screen sideways ourselves
  const carRotate = car && carSettled && win.height > win.width;
  const carInsets = carRotate ? { top: 8, bottom: 8, left: insets.top, right: insets.bottom } : insets;
  const capTop = Math.min(topH, insets.top + 160); // the open search results list doesn't count
  // big screens (web on a computer, iPad): search, tabs and cards sit in a left side panel like Apple Maps on the web
  const wide = !car && win.width >= 720;
  const panel = wide ? { right: 'auto', width: 420 } : null;
  const mapInsets = car
    ? { top: carInsets.top + 12, bottom: carInsets.bottom + 12, left: CAR_DOCK + carInsets.left + CAR_PANEL + 24, right: carInsets.right + 76 }
    : wide ? { top: 8, bottom: 8, left: 440, right: 0 }
    : { top: capTop + 8, bottom: bottomH + 8, left: 0, right: 0 };
  const snapshot = () => [
    { type: 'theme', value: theme },
    { type: 'tilt', value: prefs.tilt },
    { type: 'buildings', value: prefs.buildings },
    { type: 'saver', value: prefs.saver },
    { type: 'layout', value: car ? 'car' : 'phone' },
    { type: 'view', value: phase === 'nav' ? 'nav' : 'browse' },
    { type: 'insets', ...mapInsets },
    { type: 'blips', items: blipsRef.current },
    { type: 'demo', value: demo, speed: prefs.demoSpeed },
    ...(lastFix.current ? [{ type: 'location', lon: lastFix.current[0], lat: lastFix.current[1] }]
      : locStatus === 'denied' ? [{ type: 'location', lon: DEFAULT_CENTER[0], lat: DEFAULT_CENTER[1], fallback: true }] : []),
    ...(selected ? [{ type: 'select', lon: selected.lon, lat: selected.lat, color: colorOf(selected) }] : []),
    ...(route ? [{ type: 'route', dest: route.dest, label: route.label, preview: phase === 'preview' }] : []),
  ];
  useEffect(() => { send({ type: 'blips', items: blips }); }, [blips, send]);
  useEffect(() => { send({ type: 'theme', value: theme }); }, [theme, send]);
  useEffect(() => { send({ type: 'tilt', value: prefs.tilt }); }, [prefs.tilt, send]);
  useEffect(() => { send({ type: 'buildings', value: prefs.buildings }); }, [prefs.buildings, send]);
  useEffect(() => { send({ type: 'saver', value: prefs.saver }); }, [prefs.saver, send]);
  useEffect(() => { send({ type: 'layout', value: car ? 'car' : 'phone' }); }, [car, send]);
  useEffect(() => { send({ type: 'view', value: phase === 'nav' ? 'nav' : 'browse' }); }, [phase, send]);
  useEffect(() => { send({ type: 'demo', value: demo, speed: prefs.demoSpeed }); }, [demo, prefs.demoSpeed, send]);
  useEffect(() => { send({ type: 'overview', value: overview }); }, [overview, send]);
  const insetKey = JSON.stringify(mapInsets);
  useEffect(() => { send({ type: 'insets', ...JSON.parse(insetKey) }); }, [insetKey, send]);
  useEffect(() => {
    send(selected ? { type: 'select', lon: selected.lon, lat: selected.lat, color: colorOf(selected) } : { type: 'select', clear: true });
  }, [selected, send]);
  useEffect(() => {
    Animated.spring(sideY, { toValue: wide ? 0 : -bottomH, useNativeDriver: NATIVE, speed: 14, bounciness: 6 }).start();
  }, [bottomH, sideY, wide]);

  // ---------- drive time for the selected place ----------
  useEffect(() => {
    if (!selected || oLon == null) return; // the card only shows an answer for the place it asked about
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      driveTime([oLon, oLat], [selected.lon, selected.lat], ctrl.signal).then(r => setEta({ id: selected.id, ...r })).catch(() => {});
    }, 200);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [selected, oLon, oLat]);

  // ---------- search: your own stuff instantly, places from the web a moment later ----------
  const q = searching ? query.trim() : '';
  const localResults = useMemo(() => {
    if (!q) return [];
    const lq = q.toLowerCase();
    return [
      ...located.filter(m => m.at).map(m => ({ id: m.id, kind: 'mission', type: m.type, label: m.title, sub: m.at.label, lon: m.at.lon, lat: m.at.lat })),
      ...pins.map(p => ({ ...p, kind: 'pin' })),
      ...pois,
    ].filter(b => b.label.toLowerCase().includes(lq) || cat(b.kind).name.toLowerCase().includes(lq))
      .sort((a, b) => (origin ? distance(origin, [a.lon, a.lat]) - distance(origin, [b.lon, b.lat]) : 0))
      .slice(0, 6);
  }, [q, located, pins, pois, origin]);
  useEffect(() => {
    if (!q) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchPlaces(q, oLon == null ? null : [oLon, oLat], ctrl.signal)
        .then(items => setRemote({ q, items }))
        .catch(e => { if (e?.name !== 'AbortError') setRemote({ q, items: [] }); });
    }, 280);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, oLon, oLat]);
  const results = useMemo(() => {
    if (!q) return [];
    const webItems = remote.q === q ? remote.items : [];
    return [...localResults, ...webItems.filter(x => !localResults.some(l => l.label === x.label && distance([l.lon, l.lat], [x.lon, x.lat]) < 60))];
  }, [q, localResults, remote]);
  const searchBusy = !!q && remote.q !== q;

  // ---------- voice ----------
  useEffect(() => {
    if (phase !== 'nav' || !nav?.step || !prefs.voice || trip) return;
    const st = nav.step;
    if (spoken.current.id !== st.id) spoken.current = { id: st.id, far: false, mid: false, near: false };
    const sp = spoken.current;
    const nearDist = Math.max(35, (nav.speed || 8) * 4.5);
    if (st.icon === 'arrive') {
      if (!sp.far && st.dist > nearDist) { sp.far = true; say(`Your destination is in ${spokenDistance(st.dist, prefs.units)}.`); }
      return;
    }
    if (!sp.far) {
      sp.far = true;
      if (st.dist > nearDist + 80) say(`In ${spokenDistance(st.dist, prefs.units)}, ${lowerFirst(st.text)}.`);
      else { sp.near = true; say(`${st.text}.`); }
    } else if (!sp.mid && st.len > 900 && st.dist < 450 && st.dist > nearDist + 60) {
      sp.mid = true;
      say(`In ${spokenDistance(st.dist, prefs.units)}, ${lowerFirst(st.text)}.`);
    } else if (!sp.near && st.dist <= nearDist) {
      sp.near = true;
      say(`${st.text}.`);
    }
  }, [nav, phase, prefs.voice, prefs.units, trip]);

  // ---------- actions ----------
  const closeSearch = useCallback(() => { Keyboard.dismiss(); setSearching(false); setQuery(''); }, []);
  const select = useCallback((item, fly = true) => {
    setSelected(item);
    setTab('map');
    setEditor(null);
    if (fly && item) send({ type: 'flyTo', lon: item.lon, lat: item.lat });
  }, [send]);
  const openTab = t => {
    setSelected(null);
    setEditor(null);
    if (t === 'places') setPlaceCat(null);
    setTab(cur => (t === 'map' || cur === t ? 'map' : t));
  };

  const beginRoute = (item, mode) => {
    const missionId = item.kind === 'mission' ? item.id : null;
    setRoute({ dest: [item.lon, item.lat], label: item.label, missionId });
    setRouteInfo(null); setNav(null); setTrip(null); setOverview(false);
    setSelected(null); setTab('map'); setEditor(null);
    spoken.current = { id: null };
    if (mode === 'preview') {
      setDemo(false);
      setPhase('preview');
      send({ type: 'route', dest: [item.lon, item.lat], label: item.label, preview: true });
    } else {
      setDemo(true);
      setFollowing(true);
      setPhase('nav');
      send({ type: 'demo', value: true, speed: prefs.demoSpeed });
      send({ type: 'route', dest: [item.lon, item.lat], label: item.label, preview: false });
    }
  };
  const startNav = simulate => {
    setDemo(!!simulate);
    setFollowing(true);
    setPhase('nav');
    spoken.current = { id: null };
  };
  const quickDemo = () => {
    closeSearch();
    const o = origin || DEFAULT_CENTER;
    const withSpot = located.filter(m => m.at).map(m => ({ id: m.id, kind: 'mission', type: m.type, label: m.title, lon: m.at.lon, lat: m.at.lat }));
    const supers = shops.filter(s => s.kind === 'super');
    const pool = withSpot.length ? withSpot : supers.length ? supers : shops.length ? shops : pois;
    let target = nearest(pool.filter(p => distance(o, [p.lon, p.lat]) > 250), o) || nearest(pool, o);
    if (!target) {
      const a = Math.random() * Math.PI * 2;
      target = { id: 'demo', kind: 'place', label: 'Demo destination', lon: o[0] + Math.cos(a) * 0.013, lat: o[1] + Math.sin(a) * 0.01 };
    }
    notify(`Demo drive to ${target.label}`, 'play.fill');
    beginRoute(target, 'demo');
  };
  const endRoute = useCallback(() => {
    hush();
    setRoute(null); setRouteInfo(null); setNav(null); setTrip(null); setOverview(false);
    setDemo(false); setPhase('browse'); setFollowing(true);
    send({ type: 'clearRoute' });
  }, [send]);
  const completeMission = id => {
    haptic.success();
    setMissions(ms => ms.map(m => (m.id === id ? { ...m, done: true } : m)));
    if (selected?.id === id) setSelected(null);
    notify('Mission complete', 'flag.checkered');
  };
  const savePin = (item, name) => {
    const pin = { id: 'pin-' + Date.now(), lon: item.lon, lat: item.lat, label: (name || '').trim() || 'Pin' };
    setPins(ps => [...ps, pin]);
    setSelected({ ...pin, kind: 'pin' });
    haptic.success();
    notify(`Saved "${pin.label}"`, 'star.fill');
  };
  const syncReminders = async () => {
    let text = '';
    try { text = await Clipboard.getStringAsync(); } catch {}
    const fresh = parseReminders(text);
    if (!fresh.length) {
      haptic.warn();
      notify('Nothing copied yet. Run your Warpmap Missions shortcut first', 'exclamationmark.triangle.fill');
      setTab('help');
      return;
    }
    setMissions(old => mergeMissions(old, fresh));
    haptic.success();
    notify(`Synced ${fresh.length} mission${fresh.length === 1 ? '' : 's'}`, 'flag.fill');
  };
  const pickResult = r => {
    closeSearch();
    if (r.kind === 'place') setRecents(rs => [r, ...rs.filter(x => x.id !== r.id)].slice(0, 8));
    select(r);
  };

  // missions you make yourself
  const openNewMission = prefill => { setSelected(null); setTab('missions'); setEditor({ title: '', type: 'errand', ...prefill }); };
  const editMission = m => {
    setSelected(null); setTab('missions');
    setEditor({ id: m.id, title: m.title, type: missionTypeKey(m), spot: m.spot || null,
                where: m.spot ? 'place' : (m.grocery || m.type === 'shop') ? 'nearest' : 'none' });
  };
  const saveMission = d => {
    const o = origin || DEFAULT_CENTER;
    const spot = d.where === 'place' ? d.spot
      : d.where === 'here' ? { lon: o[0], lat: o[1], label: 'Your spot', how: 'manual' } : null;
    const grocery = d.type === 'shop' && (d.where === 'nearest' || d.where === 'place');
    let id = d.id;
    if (id) {
      setMissions(ms => ms.map(m => (m.id === id ? { ...m, title: d.title, type: d.type, grocery, spot, place: d.where === 'none' ? null : m.place } : m)));
    } else {
      const m = { ...newMission({ title: d.title, type: d.type, spot }), grocery };
      id = m.id;
      setMissions(ms => [m, ...ms]);
    }
    setEditor(null);
    if (d.where === 'map') { setPlacing(id); haptic.medium(); }
    else { setTab('missions'); notify(d.id ? 'Mission updated' : 'Mission added', 'flag.fill'); }
  };
  const deleteMission = id => {
    setMissions(ms => ms.filter(m => m.id !== id));
    setEditor(null); setSelected(null); setTab('missions');
    notify('Mission deleted', 'trash.fill');
  };

  // CarPlay-style preview
  const enterCar = async () => {
    setTab('map'); setSelected(null); setEditor(null); closeSearch();
    setCar(true); setCarSettled(false);
    try { await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE_RIGHT); } catch {}
    setTimeout(() => setCarSettled(true), 700);
  };
  const exitCar = async () => {
    setCar(false); setCarSettled(false);
    try { await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP); } catch {}
  };
  const carDestinations = useMemo(() => {
    if (!car) return [];
    const o = origin || DEFAULT_CENTER;
    // "pick" marks the mix shown under "For you"; the chips filter the rest by kind
    const nearest = (kind, n, pick) => near.filter(p => p.kind === kind).slice(0, n).map((p, i) => ({ ...p, pick: i < pick }));
    const list = [
      ...located.filter(m => m.at).map(m => ({ id: m.id, kind: 'mission', type: m.type, label: m.title, sub: m.at.label, lon: m.at.lon, lat: m.at.lat, pick: true })),
      ...pins.map(p => ({ ...p, kind: 'pin', sub: 'Saved pin', pick: true })),
      ...nearest('super', 8, 2), ...nearest('grocery', 6, 1), ...nearest('fuel', 8, 1),
      ...nearest('food', 10, 1), ...nearest('cafe', 8, 1),
    ];
    return list.map(x => ({ ...x, d: distance(o, [x.lon, x.lat]) })).sort((a, b) => a.d - b.d);
  }, [car, located, pins, near, origin]);

  // ---------- messages from the map ----------
  const handle = msg => {
    switch (msg.type) {
      case 'ready':
        ready.current = true;
        snapshot().forEach(send);
        setMapReady(true);
        break;
      case 'tap':
        if (placing) {
          const id = placing;
          setPlacing(null);
          haptic.success();
          setMissions(ms => ms.map(m => (m.id === id ? { ...m, spot: { lon: msg.lon, lat: msg.lat, label: 'Your spot', how: 'manual' } } : m)));
          notify('Mission spot set', 'flag.fill');
          setTab('missions');
        } else if (searching) closeSearch();
        else if (phase === 'browse' && !car) { setSelected(null); setTab('map'); setEditor(null); }
        break;
      case 'longPress':
        if (phase !== 'browse' || car) return;
        haptic.medium();
        closeSearch();
        select({ id: 'drop', kind: 'place', category: 'Dropped pin', label: 'Dropped pin',
                 sub: `${msg.lat.toFixed(5)}, ${msg.lon.toFixed(5)}`, lon: msg.lon, lat: msg.lat }, false);
        break;
      case 'blipTap': {
        if (phase !== 'browse') return;
        const b = findItem(msg.id);
        if (!b) return;
        haptic.select();
        if (car) { beginRoute(b, 'demo'); return; }
        closeSearch(); select(b, false);
        break;
      }
      case 'poiTap':
        if (phase !== 'browse') return;
        haptic.select();
        if (car) { beginRoute(msg.poi, 'demo'); return; }
        closeSearch(); select({ ...msg.poi, category: msg.poi.sub || cat(msg.poi.kind).name }, false);
        break;
      case 'pois':
        setPois(prev => {
          const byId = new Map(prev.map(p => [p.id, p]));
          for (const it of msg.items) byId.set(it.id, it);
          let all = [...byId.values()];
          const o = lastFix.current || (locStatus === 'denied' ? DEFAULT_CENTER : null);
          if (all.length > 2500 && o) all = all.sort((a, b) => distance(o, [a.lon, a.lat]) - distance(o, [b.lon, b.lat])).slice(0, 2500);
          return all;
        });
        break;
      case 'log':
        console.warn('[map]', msg.msg);
        notify(`Map error: ${String(msg.msg).slice(0, 90)}`, 'exclamationmark.triangle.fill');
        break;
      case 'where': setWhere({ street: msg.street, area: msg.area }); break;
      case 'follow': setFollowing(!!msg.value); break;
      case 'bearing': {
        bearingAnim.setValue(-msg.value);
        const r = Math.abs(msg.value) > 1.5;
        if (r !== rotatedRef.current) { rotatedRef.current = r; setRotated(r); }
        break;
      }
      case 'routeInfo':
        setRouteInfo({ total: msg.total, duration: msg.duration, ok: msg.ok });
        if (!msg.ok) notify('No road route found, showing a straight line', 'exclamationmark.triangle.fill');
        break;
      case 'nav': setNav(msg); break;
      case 'arrived': {
        haptic.success();
        const missionId = route?.missionId || null;
        if (prefs.voice) say(missionId ? 'Mission complete.' : 'You have arrived.');
        setTrip({ key: Date.now(), missionId, label: route?.label, trip: msg.trip });
        break;
      }
    }
  };
  const handleRef = useRef(null);
  useEffect(() => { handleRef.current = handle; });
  const onMessage = useCallback(e => {
    let msg;
    try { msg = JSON.parse(e.nativeEvent.data); } catch { return; }
    handleRef.current?.(msg);
  }, []);

  // ---------- bottom card ----------
  const sheetMax = Math.max(180, win.height - capTop - Math.max(insets.bottom, 12) - 200); // cards always fit on screen
  const pinItems = origin ? pins.map(p => ({ ...p, kind: 'pin', d: distance(origin, [p.lon, p.lat]) })).sort((a, b) => a.d - b.d) : pins;
  let sheetKey = null;
  let sheet = null;
  if (car) {
    sheetKey = null;
  } else if (phase === 'browse' && !searching) {
    if (editor) {
      sheetKey = 'editor-' + (editor.id || 'new') + (editor.spot ? '-spot' : '');
      sheet = <MissionEditor draft={editor} onSave={saveMission} onClose={() => setEditor(null)} onDelete={() => deleteMission(editor.id)} />;
    } else if (tab === 'settings') {
      sheetKey = 'settings';
      sheet = <SettingsCard maxH={sheetMax} prefs={prefs} setPref={setPref} onClose={() => setTab('map')} onHelp={() => setTab('help')} onCar={enterCar} />;
    } else if (tab === 'help') {
      sheetKey = 'help';
      sheet = <HelpCard maxH={sheetMax} onClose={() => setTab('missions')} />;
    } else if (tab === 'missions') {
      sheetKey = 'missions';
      sheet = (
        <MissionsCard maxH={sheetMax} items={located} units={prefs.units} here={origin} onClose={() => setTab('map')} onSelect={x => select(x)}
          onDone={completeMission} onSync={syncReminders} onHelp={() => setTab('help')} onNew={() => openNewMission({})} onEdit={editMission}
          onDemo={m => beginRoute({ id: m.id, kind: 'mission', label: m.title, lon: m.at.lon, lat: m.at.lat }, 'demo')}
          onPlace={m => { setTab('map'); setPlacing(m.id); haptic.medium(); }} />
      );
    } else if (tab === 'places') {
      sheetKey = 'places-' + (placeCat || 'all');
      sheet = (
        <PlacesCard maxH={sheetMax} category={placeCat} counts={counts} items={placeCat ? near.filter(p => p.kind === placeCat).slice(0, 50) : []}
          units={prefs.units} here={origin} onPickCat={setPlaceCat} onBack={() => setPlaceCat(null)}
          onSelect={x => select({ ...x, category: x.sub || cat(x.kind).name })} onClose={() => setTab('map')}
          onRefresh={() => { send({ type: 'refreshPois' }); notify('Reloading places around you', 'arrow.clockwise'); }} />
      );
    } else if (tab === 'pins') {
      sheetKey = 'pins';
      sheet = <PinsCard maxH={sheetMax} items={pinItems} units={prefs.units} here={origin} onSelect={x => select(x)} onClose={() => setTab('map')} />;
    } else if (selected) {
      sheetKey = 'place-' + selected.id;
      sheet = (
        <PlaceCard item={selected} units={prefs.units} here={origin} eta={eta && eta.id === selected.id ? eta : null}
          onClose={() => setSelected(null)} onDirections={() => beginRoute(selected, 'preview')} onDemo={() => beginRoute(selected, 'demo')}
          onMission={() => openNewMission({ title: `Go to ${selected.label}`, type: SHOP_CATS.includes(selected.kind) ? 'shop' : 'errand',
            spot: { lon: selected.lon, lat: selected.lat, label: selected.label, how: 'place' }, where: 'place' })}
          onSavePin={name => savePin(selected, name)} onDone={() => completeMission(selected.id)}
          onEdit={() => { const m = missions.find(x => x.id === selected.id); if (m) editMission(m); }}
          onDeletePin={() => { setPins(ps => ps.filter(p => p.id !== selected.id)); setSelected(null); notify('Pin deleted', 'trash.fill'); }} />
      );
    } else if (locStatus === 'denied') {
      sheetKey = 'location';
      sheet = <LocationCard web={Platform.OS === 'web'} onDemo={quickDemo} onSettings={() => {
        if (Platform.OS !== 'web') { try { Linking.openSettings(); } catch {} return; }
        // browsers: ask again; if it's blocked, only the site settings in the address bar can unblock it
        setLocTry(n => n + 1);
        notify('If nothing pops up: click the icon left of the web address, set Location to Allow, then reload', 'location.fill');
      }} />;
    }
  } else if (phase === 'preview' && route) {
    sheetKey = 'route';
    sheet = <RouteCard route={route} info={routeInfo} units={prefs.units} onStart={() => startNav(false)} onDemo={() => startNav(true)} onClose={endRoute} />;
  } else if (phase === 'nav' && !trip) {
    sheetKey = 'navbar';
    sheet = <NavBar nav={nav} units={prefs.units} onEnd={endRoute} />;
  }
  const stickySheetKey = useStickyKey(sheetKey);
  const topKey = car ? null : phase === 'nav' ? 'nav' : phase === 'browse' ? 'browse' : null;
  const stickyTopKey = useStickyKey(topKey);
  const toastKey = useStickyKey(toast ? String(toast.key) : null);
  const showSide = !car && !searching && phase === 'browse' && tab === 'map' && !editor;

  const onTopLayout = e => { const h = e.nativeEvent.layout.height; if (Math.abs(h - topH) > 2) setTopH(h); };
  const onBottomLayout = e => { const h = e.nativeEvent.layout.height; if (Math.abs(h - bottomH) > 2) setBottomH(h); };

  // the whole screen; in the CarPlay fallback it's drawn sideways
  const W = win.width, H = win.height;
  const frame = carRotate
    ? { position: 'absolute', width: H, height: W, left: (W - H) / 2, top: (H - W) / 2, transform: [{ rotate: '90deg' }] }
    : StyleSheet.absoluteFill;

  // =================== render ===================
  return (
    <View style={ST.s.root}>
      <StatusBar style={theme === 'night' ? 'light' : 'dark'} hidden={car} />
      <View style={frame}>
        <View style={car ? ST.s.carScreen : StyleSheet.absoluteFill}>
          <MapWeb webRef={web} onMessage={onMessage} />
        {car ? (
          <CarScreen insets={carInsets} phase={phase} nav={nav} units={prefs.units} where={where} demo={demo} voice={prefs.voice}
            overview={overview} destinations={carDestinations} here={origin} clock={clock} weather={weather}
            onPick={d => beginRoute(d, 'demo')} onEnd={endRoute} onExit={exitCar} onOverview={() => setOverview(o => !o)}
            onMute={() => { if (prefs.voice) hush(); setPref('voice', !prefs.voice); }}
            onRecenter={() => { setFollowing(true); send({ type: 'recenter' }); }} onZoom={by => send({ type: 'zoom', by })}
            onSoon={what => notify(what === 'search' ? 'In the car you search with Siri. Pick a place below for now' : 'Only Warpmap works in this preview', what === 'search' ? 'mic.fill' : 'car.fill')} />
        ) : null}
        </View>

        {/* ---------- top ---------- */}
        {!car ? (
          <View style={[ST.s.top, panel, { paddingTop: insets.top + 6 }]} pointerEvents="box-none" onLayout={onTopLayout}>
            <Presence key={stickyTopKey} show={!!topKey} from={-18}>
              {phase === 'nav' ? (
                <TurnCard nav={nav} units={prefs.units} arrivedLabel={trip ? trip.label || '' : null} />
              ) : (
                <TopBar units={prefs.units} here={origin} query={query} setQuery={setQuery} searching={searching} busy={searchBusy}
                  onFocus={() => { setSearching(true); setSelected(null); setTab('map'); setEditor(null); }} onCancel={closeSearch}
                  results={results} recents={recents} onPick={pickResult} tab={tab} onTab={openTab}
                  missionCount={located.length} weather={weather} clock={clock} />
              )}
            </Presence>
          </View>
        ) : null}

        {/* ---------- toast + placing banner ---------- */}
        <View style={[ST.s.toastWrap, { top: car ? carInsets.top + 12 : phase === 'preview' ? insets.top + 8 : topH + 4 }]} pointerEvents="box-none">
          <Presence show={!!placing} from={-10}>
            <LinearGradient colors={SUNSET} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={ST.s.placing}>
              <Icon name="mappin.and.ellipse" size={17} color="#fff" />
              <Text style={ST.s.placingText} numberOfLines={2}>
                {`Tap the map where “${missions.find(m => m.id === placing)?.title || 'it'}” happens`}
              </Text>
              <PressScale onPress={() => { setPlacing(null); setTab('missions'); }} hitSlop={10}>
                <Text style={ST.s.placingCancel}>CANCEL</Text>
              </PressScale>
            </LinearGradient>
          </Presence>
          <Presence key={toastKey} show={!!toast && !placing} from={-10}>
            {toast ? (
              <Panel radius={18} strong blur style={ST.s.toast}>
                <SwapIcon name={toast.icon} size={16} color={PINK} />
                <Text style={ST.s.toastText} numberOfLines={2}>{toast.text}</Text>
              </Panel>
            ) : null}
          </Presence>
        </View>

        {/* ---------- floating buttons ---------- */}
        {showSide && (
          <Animated.View style={[ST.s.side, { transform: [{ translateY: sideY }] }]} pointerEvents="box-none">
            <Presence show={rotated} from={10}>
              <PressScale onPress={() => send({ type: 'resetNorth' })} accessibilityLabel="Point north">
                <Panel radius={23} strong style={ST.s.compass}>
                  <Animated.View style={{ transform: [{ rotate: bearingAnim.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }] }}>
                    <Icon name="location.north.fill" size={20} color={PINK} weight="bold" />
                  </Animated.View>
                </Panel>
              </PressScale>
            </Presence>
            <Appear from={0} x={40} delay={60}>
            <Panel radius={14} strong blur style={ST.s.stack}>
              <StackButton icon={prefs.tilt ? 'view.2d' : 'view.3d'} label={prefs.tilt ? 'Show 2D map' : 'Show 3D map'} onPress={() => setPref('tilt', !prefs.tilt)} />
              <View style={ST.s.sep} />
              <StackButton icon={theme === 'night' ? 'sun.max.fill' : 'moon.fill'} label="Day or night"
                onPress={() => setPref('themePref', theme === 'night' ? 'day' : 'night')} />
              <View style={ST.s.sep} />
              <StackButton icon={following ? 'location.fill' : 'location'} label="Center on me" color={BLUE}
                onPress={() => { setFollowing(true); send({ type: 'recenter' }); }} />
            </Panel>
            </Appear>
            <Appear from={0} x={40} delay={130}>
              <RoundButton icon="play.fill" color={PINK} accessibilityLabel="Demo drive" onPress={quickDemo} feedback="medium" />
            </Appear>
          </Animated.View>
        )}
        {!car && phase === 'nav' && (
          <>
            <Animated.View style={[ST.s.side, { transform: [{ translateY: sideY }] }]} pointerEvents="box-none">
              <RoundButton icon={overview ? 'location.north.line.fill' : 'map.fill'} accessibilityLabel={overview ? 'Back to driving' : 'Route overview'} onPress={() => setOverview(o => !o)} />
              <RoundButton icon={prefs.voice ? 'speaker.wave.2.fill' : 'speaker.slash.fill'} accessibilityLabel={prefs.voice ? 'Mute voice' : 'Unmute voice'}
                onPress={() => { if (prefs.voice) hush(); setPref('voice', !prefs.voice); }} />
            </Animated.View>
            <Animated.View style={[ST.s.speedWrap, { transform: [{ translateY: sideY }] }]} pointerEvents="none">
              <SpeedBubble speed={nav?.speed} units={prefs.units} demo={demo} />
            </Animated.View>
            <Animated.View style={[ST.s.streetWrap, { transform: [{ translateY: sideY }] }]} pointerEvents="none">
              <StreetLabel where={where} />
            </Animated.View>
          </>
        )}

        {/* ---------- bottom ---------- */}
        {!car ? (
          <View style={[ST.s.bottom, panel, { paddingBottom: Math.max(insets.bottom, 12) + 2 }]} pointerEvents="box-none" onLayout={onBottomLayout}>
            <Presence key={stickySheetKey} show={!!sheet}>{sheet}</Presence>
          </View>
        ) : null}

        {trip ? (
          <TripSummary key={trip.key} mission={!!trip.missionId} label={trip.label} trip={trip.trip} units={prefs.units}
            onDone={() => { if (trip.missionId) completeMission(trip.missionId); endRoute(); }} onNotYet={endRoute} />
        ) : null}
        <Splash ready={mapReady && introDone} />
        {!introDone ? <StudioIntro onDone={() => setIntroDone(true)} /> : null}
      </View>
    </View>
  );
}

function StackButton({ icon, label, color, onPress }) {
  return (
    <PressScale onPress={onPress} scaleTo={0.88} hitSlop={2} style={ST.s.stackBtn} accessibilityLabel={label}>
      <SwapIcon name={icon} size={20} color={color || C.text} />
    </PressScale>
  );
}

const ST = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b0e18' },
  carScreen: { position: 'absolute', top: CAR_BEZEL, left: CAR_BEZEL, right: CAR_BEZEL, bottom: CAR_BEZEL, borderRadius: 26, overflow: 'hidden' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 10 },
  side: { position: 'absolute', right: 10, bottom: 14, gap: 10, alignItems: 'flex-end' },
  speedWrap: { position: 'absolute', left: 12, bottom: 14 },
  streetWrap: { position: 'absolute', left: 96, right: 80, bottom: 22, alignItems: 'center' },
  stack: { width: 48, alignItems: 'center' },
  compass: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  stackBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  stackLabel: { color: C.sub, fontSize: 9.5, fontWeight: '700', marginTop: 2, letterSpacing: 0.8 },
  sep: { width: 48, height: StyleSheet.hairlineWidth, backgroundColor: C.line },
  demoBtn: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  demoText: { color: '#fff', fontSize: 9.5, fontWeight: '700', letterSpacing: 1, marginTop: 1 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10 },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 16, paddingVertical: 11, maxWidth: 340 },
  toastText: { color: C.text, fontSize: 14.5, fontWeight: '600', flexShrink: 1 },
  placing: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 360, marginHorizontal: 12, borderRadius: 18 },
  placingText: { color: '#fff', fontSize: 14.5, fontWeight: '600', flexShrink: 1 },
  placingCancel: { color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 1, opacity: 0.92 },
}));
