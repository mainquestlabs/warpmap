// Top of the screen while browsing: search bar with clock + weather, the tab strip, and search results.
import { useEffect, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Appear, C, CatBadge, Icon, PINK, Panel, PressScale, Presence, Roll, Row, SwapIcon, haptic, themed } from '../ui';
import { cat } from '../cats';
import { distance, formatDistance } from '../geo';
import { weatherIcon } from '../weather';

const NATIVE = Platform.OS !== 'web';
export const TABS = [
  { key: 'map', label: 'Map', icon: 'map.fill' },
  { key: 'missions', label: 'Missions', icon: 'flag.fill' },
  { key: 'places', label: 'Places', icon: 'square.grid.2x2.fill' },
  { key: 'pins', label: 'Pins', icon: 'star.fill' },
  { key: 'settings', label: 'Settings', icon: 'gearshape.fill' },
];

// text tabs with a sliding accent underline; the active one grows a little
function Tabs({ tab, onTab, missionCount }) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, TABS.findIndex(t => t.key === tab));
  const [x] = useState(() => new Animated.Value(idx));
  useEffect(() => { Animated.spring(x, { toValue: idx, useNativeDriver: NATIVE, speed: 22, bounciness: 4 }).start(); }, [idx, x]);
  // the gear tab is narrower; the word tabs share the rest
  const GEAR = 48;
  const seg = w ? (w - GEAR) / (TABS.length - 1) : 0;
  const lineX = i => (i < TABS.length - 1 ? i * seg + seg * 0.22 : (TABS.length - 1) * seg + GEAR * 0.2);
  const lineW = i => (i < TABS.length - 1 ? seg * 0.56 : GEAR * 0.6);
  return (
    <Panel radius={16} strong blur style={ST.s.tabs}>
      <View style={ST.s.tabsInner} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {TABS.map((t, i) => {
          const on = t.key === tab;
          const near = { inputRange: [i - 1, i, i + 1], outputRange: [1, 1.12, 1], extrapolate: 'clamp' };
          return (
            <Pressable key={t.key} style={t.key === 'settings' ? ST.s.gearTab : ST.s.tab} onPress={() => { haptic.select(); onTab(t.key); }}
              accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}>
              {t.key === 'settings' ? (
                <Animated.View style={{ transform: [{ scale: x.interpolate(near) },
                  { rotate: x.interpolate({ inputRange: [i - 1, i], outputRange: ['-120deg', '0deg'], extrapolate: 'clamp' }) }] }}>
                  <Icon name="gearshape.fill" size={18} color={on ? C.text : C.dim} />
                </Animated.View>
              ) : (
                <Animated.Text style={[ST.s.tabLabel, { color: on ? C.text : C.dim, transform: [{ scale: x.interpolate(near) }] }]} numberOfLines={1}>
                  {t.label}
                  {t.key === 'missions' && missionCount ? <Text style={ST.s.tabCount}>{` ${missionCount}`}</Text> : null}
                </Animated.Text>
              )}
            </Pressable>
          );
        })}
        {seg > 0 && (
          <Animated.View pointerEvents="none" style={[ST.s.underline, { left: 0, width: 1, transformOrigin: 'left',
            transform: [
              { translateX: x.interpolate({ inputRange: TABS.map((_, i) => i), outputRange: TABS.map((_, i) => lineX(i)) }) },
              { scaleX: x.interpolate({ inputRange: TABS.map((_, i) => i), outputRange: TABS.map((_, i) => lineW(i)) }) },
            ] }]} />
        )}
      </View>
    </Panel>
  );
}

function WeatherChip({ weather, clock }) {
  return (
    <View style={ST.s.weather}>
      {weather ? <Icon name={weatherIcon(weather.code, weather.day)} size={16} color={C.sub} /> : null}
      {weather ? <Roll value={`${weather.temp}°`} style={ST.s.temp} /> : null}
      <Roll value={clock} style={ST.s.clock} />
    </View>
  );
}

export default function TopBar({
  units, here, query, setQuery, searching, busy, onFocus, onCancel, results, recents, onPick,
  tab, onTab, missionCount, weather, clock,
}) {
  const dist = r => (here ? formatDistance(distance(here, [r.lon, r.lat]), units) : null);
  const local = results.filter(r => r.kind !== 'place');
  const places = results.filter(r => r.kind === 'place');

  const renderRow = (r, i) => {
    const k = cat(r.kind);
    return (
      <Appear key={r.id} delay={Math.min(i, 8) * 28} from={10}>
        <Row badge={<CatBadge colors={k.c} icon={k.icon} size={34} round={r.kind === 'place' || r.kind === 'pin'} />}
          title={r.label} sub={[r.category || r.sub || k.name].filter(Boolean).join(' · ')} trailing={dist(r)}
          onPress={() => { Keyboard.dismiss(); onPick(r); }} />
      </Appear>
    );
  };

  return (
    <View pointerEvents="box-none">
      <Panel radius={14} strong blur style={ST.s.bar}>
        <SwapIcon key={searching ? 'on' : 'off'} name="magnifyingglass" size={17} color={searching ? PINK : C.sub} weight="semibold" />
        <TextInput
          value={query} onChangeText={setQuery} onFocus={onFocus}
          placeholder="Search" placeholderTextColor={C.dim}
          returnKeyType="search" autoCorrect={false} clearButtonMode="while-editing" keyboardAppearance={C.scheme}
          selectionColor={PINK} style={ST.s.input}
        />
        {searching ? (
          <Appear from={0} x={20}>
            <PressScale onPress={onCancel} feedback="light" hitSlop={10}>
              <Text style={ST.s.cancel}>Cancel</Text>
            </PressScale>
          </Appear>
        ) : (
          <Appear from={0} x={14}><WeatherChip weather={weather} clock={clock} /></Appear>
        )}
      </Panel>

      <Presence show={!searching} from={-10}>
        <Appear delay={80} from={-6} style={{ marginTop: 8 }}>
          <Tabs tab={tab} onTab={onTab} missionCount={missionCount} />
        </Appear>
      </Presence>

      <Presence show={searching} from={-12}>
        <Panel radius={16} strong blur style={ST.s.results}>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false}>
            {!query.trim() ? (
              recents.length ? (
                <>
                  <Text style={ST.s.section}>RECENT</Text>
                  {recents.map(renderRow)}
                </>
              ) : (
                <Text style={ST.s.hint}>Search for a store, an address, or one of your pins.</Text>
              )
            ) : results.length === 0 ? (
              <Text style={ST.s.hint}>{busy ? 'Searching…' : 'No matches nearby. Try another name or address.'}</Text>
            ) : (
              <>
                {local.length ? <Text style={ST.s.section}>ON YOUR MAP</Text> : null}
                {local.map(renderRow)}
                {places.length ? <Text style={ST.s.section}>PLACES</Text> : null}
                {places.map((r, i) => renderRow(r, i + local.length))}
              </>
            )}
          </ScrollView>
        </Panel>
      </Presence>
    </View>
  );
}

const ST = themed(() => StyleSheet.create({
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 14, gap: 8 },
  input: { flex: 1, color: C.text, fontSize: 17, fontWeight: '400', letterSpacing: -0.4, height: '100%', position: 'relative', zIndex: 1, outlineStyle: 'none' },
  cancel: { color: PINK, fontWeight: '400', fontSize: 17, paddingLeft: 6 },
  weather: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  clock: { color: C.text, fontWeight: '600', fontSize: 15, marginLeft: 6, fontVariant: ['tabular-nums'] },
  temp: { color: C.sub, fontWeight: '500', fontSize: 15, fontVariant: ['tabular-nums'] },
  tabs: { padding: 0 },
  tabsInner: { flexDirection: 'row', height: 46 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  gearTab: { width: 48, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontWeight: '700', fontSize: 11.5, letterSpacing: 1.1, textTransform: 'uppercase' },
  tabCount: { color: PINK, fontWeight: '800' },
  underline: { position: 'absolute', bottom: 7, height: 2.5, borderRadius: 2, backgroundColor: PINK },
  results: { marginTop: 8, paddingVertical: 6, paddingHorizontal: 8 },
  section: { color: C.dim, fontSize: 12, fontWeight: '700', letterSpacing: 1.2, marginTop: 10, marginBottom: 2, marginLeft: 8 },
  hint: { color: C.sub, fontSize: 15, padding: 14, textAlign: 'center' },
}));
