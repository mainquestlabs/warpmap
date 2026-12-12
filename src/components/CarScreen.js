// A CarPlay-style preview: how Warpmap could look on a car's dashboard screen (landscape).
// Real CarPlay needs Apple's CarPlay entitlement and a native build; this shows the look.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Appear, C, CatBadge, Icon, PINK, Panel, PressScale, Roll, SwapIcon, haptic, themed } from '../ui';
import { NavBar, SpeedBubble, StreetLabel, TurnCard } from './NavHUD';
import { itemBadge } from './Cards';
import { cat } from '../cats';
import { distance, formatDistance } from '../geo';
import { weatherIcon } from '../weather';

export const CAR_DOCK = 84;
export const CAR_PANEL = 320;
export const CAR_BEZEL = 6;

const CHIPS = [
  { key: 'all', label: 'For you', icon: 'sparkles' },
  { key: 'mission', label: 'Missions', icon: 'flag.fill' },
  { key: 'fuel', label: 'Gas', icon: 'fuelpump.fill' },
  { key: 'food', label: 'Food', icon: 'fork.knife' },
  { key: 'cafe', label: 'Coffee', icon: 'cup.and.saucer.fill' },
  { key: 'shop', label: 'Groceries', icon: 'cart.fill' },
];
const matches = (chip, d) => (chip === 'all' ? d.pick
  : chip === 'shop' ? d.kind === 'super' || d.kind === 'grocery'
  : chip === 'mission' ? d.kind === 'mission' || d.kind === 'pin'
  : d.kind === chip);

// squircle app icon with a soft top shine, like the real CarPlay home screen
function AppIcon({ colors, icon, active, onPress, label, delay }) {
  return (
    <Appear delay={delay} from={0} pop={0.5}>
      <PressScale onPress={onPress} scaleTo={0.88} accessibilityLabel={label}>
        <View style={[ST.s.appSlot, active && ST.s.appSlotOn]}>
          <LinearGradient colors={colors} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={ST.s.appIcon}>
            <View style={ST.s.appShine} />
            <Icon name={icon} size={26} color="#fff" weight="bold" />
          </LinearGradient>
        </View>
      </PressScale>
    </Appear>
  );
}

function Chip({ chip, on, onPress, delay }) {
  return (
    <Appear delay={delay} from={0} x={16}>
      <PressScale onPress={onPress} scaleTo={0.92} feedback="select" accessibilityLabel={chip.label}>
        <View style={[ST.s.chip, on && { backgroundColor: PINK }]}>
          <Icon name={chip.icon} size={14} color={on ? '#fff' : C.text} />
          <Text style={[ST.s.chipText, on && { color: '#fff' }]}>{chip.label}</Text>
        </View>
      </PressScale>
    </Appear>
  );
}

function CarButton({ icon, label, color, onPress }) {
  return (
    <PressScale onPress={onPress} scaleTo={0.85} accessibilityLabel={label} style={ST.s.carBtn}>
      <SwapIcon name={icon} size={22} color={color || C.text} weight="semibold" />
    </PressScale>
  );
}

export default function CarScreen({
  insets, phase, nav, units, where, demo, voice, overview, destinations, here, clock, weather,
  onPick, onEnd, onExit, onOverview, onMute, onRecenter, onZoom, onSoon,
}) {
  const [chip, setChip] = useState('all');
  const left = CAR_DOCK + insets.left;
  const driving = phase === 'nav';
  const list = destinations.filter(d => matches(chip, d)).slice(0, 12);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* ---------- sidebar: status, apps, home ---------- */}
      <View style={[ST.s.dock, { width: left, paddingLeft: insets.left, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <BlurView intensity={80} tint="systemChromeMaterialDark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, ST.s.dockTint]} />
        <Roll value={clock} style={ST.s.clock} />
        <View style={ST.s.status}>
          <Icon name="cellularbars" size={12} color="#fff" />
          <Text style={ST.s.statusText}>5G</Text>
        </View>
        {weather ? (
          <View style={ST.s.wx}>
            <Icon name={weatherIcon(weather.code, weather.day)} size={12} color="#ffd36b" />
            <Text style={ST.s.wxText}>{weather.temp}°</Text>
          </View>
        ) : null}
        <View style={ST.s.apps}>
          <AppIcon colors={['#ff5c93', '#ff2d78', '#b8124f']} icon="location.north.fill" active label="Warpmap" onPress={onRecenter} delay={80} />
          <AppIcon colors={['#ff7a8a', '#fa233b']} icon="music.note" label="Music" onPress={onSoon} delay={140} />
          <AppIcon colors={['#5ef08a', '#1fbf4e']} icon="phone.fill" label="Phone" onPress={onSoon} delay={200} />
        </View>
        <PressScale onPress={onExit} scaleTo={0.88} feedback="medium" accessibilityLabel="Exit CarPlay preview">
          <View style={ST.s.home}>
            <Icon name="square.grid.2x2.fill" size={20} color="#fff" />
          </View>
          <Text style={ST.s.homeText}>Exit</Text>
        </PressScale>
      </View>

      {/* ---------- left cards ---------- */}
      {driving ? (
        <>
          <Appear key="turn" from={-20} pop={0.95} style={[ST.s.panelAt, { left: left + 12, top: insets.top + 12, width: CAR_PANEL }]}>
            <TurnCard nav={nav} units={units} compact />
          </Appear>
          <Appear key="eta" from={20} pop={0.95} style={[ST.s.panelAt, { left: left + 12, bottom: insets.bottom + 12, width: CAR_PANEL }]}>
            <NavBar nav={nav} units={units} onEnd={onEnd} />
          </Appear>
        </>
      ) : (
        <Appear key="dest" from={0} x={-30} style={[ST.s.panelAt, { left: left + 12, top: insets.top + 12, bottom: insets.bottom + 12, width: CAR_PANEL }]}>
          <Panel radius={26} strong blur style={ST.s.destPanel}>
            <PressScale onPress={() => { haptic.light(); onSoon('search'); }} scaleTo={0.97} accessibilityLabel="Search">
              <View style={ST.s.search}>
                <Icon name="magnifyingglass" size={16} color={C.sub} />
                <Text style={ST.s.searchText}>Where to?</Text>
              </View>
            </PressScale>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={ST.s.chips} contentContainerStyle={{ gap: 6, paddingRight: 6 }}>
              {CHIPS.map((c, i) => <Chip key={c.key} chip={c} on={chip === c.key} onPress={() => setChip(c.key)} delay={80 + i * 40} />)}
            </ScrollView>
            <ScrollView style={{ marginTop: 4 }} showsVerticalScrollIndicator={false}>
              {list.length === 0 ? (
                <Appear key={'empty' + chip} from={8}>
                  <Text style={ST.s.empty}>Nothing here yet. Missions, pins and places near you show up as the map loads.</Text>
                </Appear>
              ) : list.map((d, i) => (
                <Appear key={chip + d.id} delay={Math.min(i, 8) * 40} from={0} x={-18}>
                  <PressScale onPress={() => onPick(d)} scaleTo={0.97} feedback="medium" accessibilityLabel={d.label}>
                    <View style={ST.s.destRow}>
                      {d.kind === 'mission' || d.kind === 'pin' ? itemBadge(d, 40) : <CatBadge colors={cat(d.kind).c} icon={cat(d.kind).icon} size={40} />}
                      <View style={{ flex: 1 }}>
                        <Text style={ST.s.destTitle} numberOfLines={1}>{d.label}</Text>
                        <Text style={ST.s.destSub} numberOfLines={1}>
                          {[here ? formatDistance(distance(here, [d.lon, d.lat]), units) : null, d.sub || cat(d.kind).name].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                      <View style={ST.s.go}><Icon name="car.fill" size={14} color="#fff" /></View>
                    </View>
                  </PressScale>
                </Appear>
              ))}
            </ScrollView>
          </Panel>
        </Appear>
      )}

      {/* ---------- right controls: glass pills, like Apple Maps on CarPlay ---------- */}
      <View style={[ST.s.right, { right: insets.right + 12, top: insets.top + 12, bottom: insets.bottom + 12 }]} pointerEvents="box-none">
        <Appear from={0} x={30} delay={120}>
          <Panel radius={18} strong blur style={ST.s.pill}>
            {driving ? (
              <>
                <CarButton icon={overview ? 'location.north.line.fill' : 'map.fill'} label={overview ? 'Back to driving' : 'Route overview'} onPress={onOverview} />
                <View style={ST.s.sep} />
                <CarButton icon={voice ? 'speaker.wave.2.fill' : 'speaker.slash.fill'} label={voice ? 'Mute' : 'Unmute'} onPress={onMute} />
              </>
            ) : (
              <>
                <CarButton icon="plus" label="Zoom in" onPress={() => onZoom(1)} />
                <View style={ST.s.sep} />
                <CarButton icon="minus" label="Zoom out" onPress={() => onZoom(-1)} />
              </>
            )}
          </Panel>
        </Appear>
        {!driving ? (
          <Appear from={0} x={30} delay={190}>
            <Panel radius={18} strong blur style={ST.s.pill}>
              <CarButton icon="location.fill" label="Center on me" color="#0a84ff" onPress={onRecenter} />
            </Panel>
          </Appear>
        ) : null}
      </View>

      {driving ? (
        <>
          <View pointerEvents="none" style={[ST.s.street, { left: left + CAR_PANEL + 24, right: insets.right + 84, bottom: insets.bottom + 16 }]}>
            <StreetLabel where={where} />
          </View>
          <View pointerEvents="none" style={[ST.s.speedAt, { right: insets.right + 84, bottom: insets.bottom + 12 }]}>
            <SpeedBubble speed={nav?.speed} units={units} demo={demo} />
          </View>
        </>
      ) : null}
    </View>
  );
}

const ST = themed(() => StyleSheet.create({
  dock: { position: 'absolute', left: 0, top: 0, bottom: 0, alignItems: 'center', overflow: 'hidden' },
  dockTint: { backgroundColor: 'rgba(0,0,0,0.55)', borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: 'rgba(255,255,255,0.12)' },
  clock: { color: '#fff', fontSize: 17, fontWeight: '600', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  status: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  statusText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  wx: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  wxText: { color: 'rgba(235,235,245,0.6)', fontSize: 11, fontWeight: '500' },
  apps: { flex: 1, justifyContent: 'center', gap: 4 },
  appSlot: { padding: 5, borderRadius: 18 },
  appSlotOn: { backgroundColor: 'rgba(255,255,255,0.16)' },
  appIcon: { width: 50, height: 50, borderRadius: 12.5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  appShine: { position: 'absolute', top: 0, left: 0, right: 0, height: 26, backgroundColor: 'rgba(255,255,255,0.13)' },
  home: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  homeText: { color: 'rgba(235,235,245,0.6)', fontSize: 10, fontWeight: '600', textAlign: 'center', marginTop: 3 },
  panelAt: { position: 'absolute' },
  destPanel: { flex: 1, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4 },
  search: { height: 42, borderRadius: 12, backgroundColor: C.fill, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  searchText: { color: C.sub, fontSize: 17, letterSpacing: -0.3 },
  chips: { flexGrow: 0, flexShrink: 0, height: 34, marginTop: 10, marginBottom: 4 },
  chip: { height: 32, borderRadius: 16, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.fill },
  chipText: { color: C.text, fontSize: 14, fontWeight: '600', letterSpacing: -0.2 },
  destRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 2,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  destTitle: { color: C.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.4 },
  destSub: { color: C.sub, fontSize: 14, marginTop: 1 },
  go: { width: 34, height: 34, borderRadius: 17, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center' },
  empty: { color: C.sub, fontSize: 15, marginTop: 14, lineHeight: 21 },
  right: { position: 'absolute', justifyContent: 'center', gap: 10 },
  pill: { width: 56, alignItems: 'center' },
  carBtn: { width: 56, height: 54, alignItems: 'center', justifyContent: 'center' },
  sep: { width: 56, height: StyleSheet.hairlineWidth, backgroundColor: C.line },
  street: { position: 'absolute', alignItems: 'center' },
  speedAt: { position: 'absolute' },
}));
