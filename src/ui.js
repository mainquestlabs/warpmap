// Warpmap's design kit, Apple Maps (iOS 26) style: light glass by day, dark glass at night,
// SF Pro type, one solid accent color, round category icons, springy presses, quiet animations.
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import * as Haptics from 'expo-haptics';

export const PINK = '#ff2d78';
export const ORANGE = '#ff9f0a';
export const TEAL = '#64d2ff';
export const RED = '#ff3b30';
export const BLUE = '#0a84ff';
export const GREEN = '#30d158';
export const SUNSET = [PINK, PINK]; // kept for older call sites; Apple style is a flat accent
export const ROUNDED = undefined;

// Apple's semantic colors. C is swapped in place between light and dark (see setScheme).
const DARK = {
  scheme: 'dark', text: '#ffffff', sub: 'rgba(235,235,245,0.6)', dim: 'rgba(235,235,245,0.3)',
  faint: 'rgba(118,118,128,0.24)', fill: 'rgba(118,118,128,0.24)', line: 'rgba(84,84,88,0.6)',
  panel: 'rgba(28,28,30,0.72)', solid: 'rgba(28,28,30,0.94)', edge: 'rgba(255,255,255,0.10)', thumb: 'rgba(99,99,102,1)',
};
const LIGHT = {
  scheme: 'light', text: '#000000', sub: 'rgba(60,60,67,0.6)', dim: 'rgba(60,60,67,0.3)',
  faint: 'rgba(118,118,128,0.12)', fill: 'rgba(118,118,128,0.12)', line: 'rgba(60,60,67,0.2)',
  panel: 'rgba(255,255,255,0.7)', solid: 'rgba(250,250,252,0.94)', edge: 'rgba(0,0,0,0.06)', thumb: '#ffffff',
};
export const C = { ...DARK };
const restylers = [];
// files call this so their StyleSheets are rebuilt when day/night flips
export function themed(make) {
  const box = { s: make() };
  restylers.push(() => { box.s = make(); });
  return box;
}
export function setScheme(dark) {
  const next = dark ? DARK : LIGHT;
  if (C.scheme === next.scheme) return;
  Object.assign(C, next);
  restylers.forEach(fn => fn());
}
const NATIVE = Platform.OS !== 'web';
const LIQUID = Platform.OS === 'ios' && (() => {
  try { return isLiquidGlassAvailable() && isGlassEffectAPIAvailable(); } catch { return false; }
})();

// ---------- haptics ----------
const safe = fn => { try { const p = fn(); if (p && p.catch) p.catch(() => {}); } catch {} };
export const haptic = {
  light: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  rigid: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid)),
  select: () => safe(() => Haptics.selectionAsync()),
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warn: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};

// ---------- icons: SF Symbols on iPhone, Material Symbols elsewhere ----------
const MAT = {
  magnifyingglass: 'search', 'location.fill': 'near_me', location: 'near_me', 'location.north.line.fill': 'navigation',
  'moon.fill': 'dark_mode', 'sun.max.fill': 'light_mode', 'cart.fill': 'shopping_cart', 'basket.fill': 'shopping_basket',
  'star.fill': 'star', star: 'star_border', 'flag.fill': 'flag', mappin: 'location_on', 'mappin.and.ellipse': 'pin_drop',
  xmark: 'close', 'arrow.triangle.turn.up.right.diamond.fill': 'directions', 'car.fill': 'directions_car',
  'trash.fill': 'delete', checkmark: 'check', 'gearshape.fill': 'settings', 'chevron.right': 'chevron_right', 'chevron.left': 'chevron_left',
  'arrow.clockwise': 'sync', 'arrow.turn.up.left': 'turn_left', 'arrow.turn.up.right': 'turn_right',
  'arrow.up.left': 'turn_slight_left', 'arrow.up.right': 'turn_slight_right', 'arrow.uturn.down': 'u_turn_left',
  'arrow.up': 'straight', 'arrow.triangle.merge': 'merge', 'arrow.triangle.turn.up.right.circle': 'roundabout_right',
  'flag.checkered': 'sports_score', 'play.fill': 'play_arrow', 'speaker.wave.2.fill': 'volume_up',
  'speaker.slash.fill': 'volume_off', 'map.fill': 'map', 'view.3d': 'view_in_ar', 'view.2d': 'map',
  'location.north.fill': 'north', 'clock.fill': 'schedule', 'bolt.fill': 'bolt', pencil: 'edit', plus: 'add', minus: 'remove',
  'exclamationmark.triangle.fill': 'warning', 'fork.knife': 'restaurant', 'cup.and.saucer.fill': 'local_cafe',
  'fuelpump.fill': 'local_gas_station', 'pills.fill': 'medication', 'wineglass.fill': 'local_bar', 'tshirt.fill': 'checkroom',
  scissors: 'content_cut', dollarsign: 'attach_money', 'dumbbell.fill': 'fitness_center', 'cross.fill': 'local_hospital',
  checklist: 'checklist', 'briefcase.fill': 'work', sparkles: 'celebration', 'square.grid.2x2.fill': 'grid_view',
  cellularbars: 'signal_cellular_alt', 'mic.fill': 'mic',
  'music.note': 'music_note', 'phone.fill': 'call', 'message.fill': 'sms', 'sun.max': 'sunny',
  'moon.stars.fill': 'bedtime', 'cloud.sun.fill': 'partly_cloudy_day', 'cloud.moon.fill': 'partly_cloudy_night', 'cloud.fill': 'cloud',
  'cloud.fog.fill': 'foggy', 'cloud.drizzle.fill': 'rainy', 'cloud.rain.fill': 'rainy', 'cloud.snow.fill': 'weather_snowy',
  'cloud.bolt.rain.fill': 'thunderstorm', 'gauge.with.dots.needle.67percent': 'speed', timer: 'timer',
  'point.topleft.down.to.point.bottomright.curvepath.fill': 'route', 'list.bullet': 'checklist', 'house.fill': 'dashboard',
};
export function Icon({ name, size = 22, color, weight = 'semibold' }) {
  const mat = MAT[name] || 'circle';
  return (
    <SymbolView name={{ ios: name, android: mat, web: mat }} size={size} tintColor={color || C.text} weight={weight}
      resizeMode="scaleAspectFit" style={{ width: size, height: size }} />
  );
}

// ---------- glass ----------
// blur: frost the map behind it heavily (sheets, tab bar, search) so text is always easy to read.
export function Panel({ radius = 22, style, children, pointerEvents, strong, blur }) {
  const dark = C.scheme === 'dark';
  const round = [StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }];
  const frost = blur || !LIQUID;
  return (
    <View pointerEvents={pointerEvents} style={[{ borderRadius: radius }, S.s.shadow, style]}>
      {frost ? (
        <BlurView pointerEvents="none" intensity={blur ? 100 : dark ? 60 : 80}
          tint={blur ? (dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight') : (dark ? 'systemThickMaterialDark' : 'systemThickMaterialLight')}
          style={round} />
      ) : null}
      {LIQUID ? (
        <GlassView pointerEvents="none" style={round} glassEffectStyle="regular" colorScheme={C.scheme}
          tintColor={dark
            ? (blur ? 'rgba(28,28,30,0.55)' : strong ? 'rgba(28,28,30,0.5)' : 'rgba(28,28,30,0.3)')
            : (blur ? 'rgba(255,255,255,0.6)' : strong ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.3)')} />
      ) : (
        <View pointerEvents="none" style={[round, {
          backgroundColor: blur ? C.solid : strong ? C.solid : C.panel, borderWidth: StyleSheet.hairlineWidth, borderColor: C.edge,
        }]} />
      )}
      {children}
    </View>
  );
}

// ---------- press with a spring ----------
export function PressScale({ onPress, onLongPress, children, style, grow, scaleTo = 0.95, feedback = 'light', disabled, hitSlop = 6, accessibilityLabel }) {
  const [s] = useState(() => new Animated.Value(1));
  const to = v => Animated.spring(s, { toValue: v, useNativeDriver: NATIVE, speed: 40, bounciness: v === 1 ? 6 : 0 }).start();
  return (
    <Pressable disabled={disabled} hitSlop={hitSlop} style={grow ? { flex: 1 } : undefined}
      onPressIn={() => to(scaleTo)} onPressOut={() => to(1)} onLongPress={onLongPress}
      onPress={() => { if (feedback) haptic[feedback]?.(); onPress?.(); }}
      accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      <Animated.View style={[style, { transform: [{ scale: s }] }, disabled && { opacity: 0.4 }]}>{children}</Animated.View>
    </Pressable>
  );
}

// main action: a flat accent fill (the name stays for older call sites)
export function GradientButton({ icon, label, sub, onPress, height = 50, grow, style, feedback = 'medium', color = PINK }) {
  return (
    <PressScale onPress={onPress} grow={grow} feedback={feedback} style={style} accessibilityLabel={label}>
      <View style={[S.s.primary, { height, backgroundColor: color, borderRadius: Math.min(14, height / 2) }]}>
        {icon ? <Icon name={icon} size={Math.round(height * 0.36)} color="#fff" /> : null}
        {label ? <Text style={S.s.primaryLabel} numberOfLines={1}>{label}</Text> : null}
        {sub ? <Text style={S.s.primarySub} numberOfLines={1}>{sub}</Text> : null}
      </View>
    </PressScale>
  );
}

// secondary action: Apple's gray fill
export function HudButton({ icon, label, onPress, height = 44, grow, color, active, style, feedback, badge }) {
  return (
    <PressScale onPress={onPress} grow={grow} feedback={feedback} style={style} accessibilityLabel={label}>
      <View style={[S.s.secondary, { height, borderRadius: Math.min(12, height / 2), backgroundColor: active ? PINK : C.fill }]}>
        {icon ? <Icon name={icon} size={Math.round(height * 0.38)} color={active ? '#fff' : color || PINK} /> : null}
        {label ? <Text style={[S.s.secondaryLabel, active && { color: '#fff' }]} numberOfLines={1}>{label}</Text> : null}
      </View>
      {badge ? <Badge value={badge} /> : null}
    </PressScale>
  );
}

// Apple Maps action tile: icon on top, small label under it
export function ActionTile({ icon, label, onPress, primary, color, feedback }) {
  return (
    <PressScale onPress={onPress} grow feedback={feedback} accessibilityLabel={label}>
      <View style={[S.s.tile, { backgroundColor: primary ? PINK : C.fill }]}>
        <Icon name={icon} size={21} color={primary ? '#fff' : color || PINK} />
        <Text style={[S.s.tileLabel, { color: primary ? '#fff' : color || PINK }]} numberOfLines={1}>{label}</Text>
      </View>
    </PressScale>
  );
}

export function RoundButton({ icon, onPress, size = 48, color, badge, accessibilityLabel, feedback, iconSize, label }) {
  return (
    <PressScale onPress={onPress} feedback={feedback} accessibilityLabel={accessibilityLabel || label}>
      <Panel radius={size / 2} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={iconSize || Math.round(size * 0.4)} color={color || C.text} />
      </Panel>
      {badge ? <Badge value={badge} /> : null}
    </PressScale>
  );
}

// small gray "x" like Apple's sheets
export function CloseButton({ onPress, label = 'Close' }) {
  return (
    <PressScale onPress={onPress} hitSlop={10} accessibilityLabel={label}>
      <View style={S.s.close}><Icon name="xmark" size={12} color={C.sub} weight="bold" /></View>
    </PressScale>
  );
}

export function Badge({ value }) {
  return (
    <Appear key={String(value)} from={0} pop={0.3} style={S.s.badge} pointerEvents="none">
      <Text style={S.s.badgeText}>{value}</Text>
    </Appear>
  );
}

// round category icon, the same family as the map's icons
export function CatBadge({ colors, icon, letter, size = 36 }) {
  return (
    <View style={[S.s.catShadow, { width: size, height: size, borderRadius: size / 2 }]}>
      <LinearGradient colors={colors} style={{ flex: 1, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
        {letter
          ? <Text style={[S.s.catLetter, { fontSize: size * 0.48 }]}>{letter}</Text>
          : <Icon name={icon} size={Math.round(size * 0.5)} color="#fff" />}
      </LinearGradient>
    </View>
  );
}

export function Card({ children, style }) {
  return (
    <Panel radius={30} strong blur style={[{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16 }, style]}>
      <View style={S.s.grabber} />
      {children}
    </Panel>
  );
}

// small colored line above a title, Apple Maps style ("Supermarket", "Mission")
export function Kicker({ children, color }) {
  return <Text style={[S.s.kicker, { color: color || C.sub }]}>{children}</Text>;
}

// ---------- animations ----------
export function Appear({ children, from = 18, x = 0, delay = 0, pop = 1, spin = 0, style, pointerEvents = 'box-none' }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.spring(v, { toValue: 1, useNativeDriver: NATIVE, speed: 16, bounciness: 3 }),
    ]).start();
  }, [v, delay]);
  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, {
      opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }),
      transform: [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
        { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [x, 0] }) },
        { scale: v.interpolate({ inputRange: [0, 1], outputRange: [pop, 1] }) },
        { rotate: v.interpolate({ inputRange: [0, 1], outputRange: [`${spin}deg`, '0deg'] }) },
      ],
    }]}>
      {children}
    </Animated.View>
  );
}

// an icon that springs and turns whenever it changes (sun -> moon, 2D -> 3D...)
export function SwapIcon({ name, size, color, weight }) {
  return (
    <Appear key={name} from={0} pop={0.4} spin={-90} pointerEvents="none">
      <Icon name={name} size={size} color={color} weight={weight} />
    </Appear>
  );
}

// a number or short text that rolls up when it changes
export function Roll({ value, style, lines }) {
  return (
    <Appear key={String(value)} from={8} pointerEvents="none">
      <Text style={style} numberOfLines={lines}>{value}</Text>
    </Appear>
  );
}

export function Presence({ show, children, from = 30, style }) {
  const [v] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(show);
  const [kept, setKept] = useState(children);
  // remember what we were showing, so it can animate out after the parent stops passing it
  if (show && kept !== children) setKept(children);
  if (show && !mounted) setMounted(true);
  useEffect(() => {
    if (show) {
      Animated.spring(v, { toValue: 1, useNativeDriver: NATIVE, speed: 18, bounciness: 3 }).start();
    } else {
      Animated.timing(v, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE })
        .start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [show, v]);
  if (!show && !mounted) return null;
  return (
    <Animated.View pointerEvents={show ? 'box-none' : 'none'} style={[style, {
      opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
      transform: [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
        { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
      ],
    }]}>
      {show ? children : kept}
    </Animated.View>
  );
}

// iOS segmented control
export function Segmented({ options, value, onChange }) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex(o => o.value === value));
  const [x] = useState(() => new Animated.Value(idx));
  useEffect(() => { Animated.spring(x, { toValue: idx, useNativeDriver: NATIVE, speed: 24, bounciness: 2 }).start(); }, [idx, x]);
  const seg = w ? (w - 4) / options.length : 0;
  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)} style={S.s.segTrack}>
      {seg > 0 && (
        <Animated.View style={[S.s.segThumb, { width: seg, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, seg] }) }] }]} />
      )}
      {options.map(o => (
        <Pressable key={String(o.value)} style={S.s.segItem} onPress={() => { haptic.select(); onChange(o.value); }} accessibilityRole="button" accessibilityLabel={o.label}>
          {o.icon ? <Icon name={o.icon} size={13} color={C.text} /> : null}
          <Text style={[S.s.segText, { fontWeight: o.value === value ? '600' : '500' }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// a list row
export function Row({ badge, title, sub, right, onPress, onLongPress, trailing }) {
  const body = (
    <View style={S.s.row}>
      {badge}
      <View style={S.s.rowText}>
        <Text style={S.s.rowTitle} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={S.s.rowSub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {trailing ? <Text style={S.s.rowTrail}>{trailing}</Text> : null}
      {right}
    </View>
  );
  if (!onPress && !onLongPress) return body;
  return <PressScale onPress={onPress} onLongPress={onLongPress} scaleTo={0.98} feedback="select">{body}</PressScale>;
}

const S = themed(() => StyleSheet.create({
  shadow: { shadowColor: '#000', shadowOpacity: C.scheme === 'dark' ? 0.35 : 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 18 },
  primaryLabel: { color: '#fff', fontWeight: '600', fontSize: 17, letterSpacing: -0.4 },
  primarySub: { color: 'rgba(255,255,255,0.85)', fontWeight: '500', fontSize: 15, fontVariant: ['tabular-nums'] },
  secondary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14 },
  secondaryLabel: { color: C.text, fontWeight: '600', fontSize: 15, letterSpacing: -0.2 },
  tile: { height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tileLabel: { fontSize: 12, fontWeight: '600', letterSpacing: -0.1 },
  close: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: PINK,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] },
  catShadow: { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  catLetter: { color: '#fff', fontWeight: '700', letterSpacing: -0.5 },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: C.dim, marginBottom: 10 },
  kicker: { fontWeight: '500', fontSize: 14, letterSpacing: -0.1 },
  segTrack: { height: 32, borderRadius: 9, padding: 2, flexDirection: 'row', backgroundColor: C.fill },
  segThumb: { position: 'absolute', top: 2, left: 2, bottom: 2, borderRadius: 7, backgroundColor: C.thumb,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  segItem: { flex: 1, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  segText: { color: C.text, fontSize: 13, letterSpacing: -0.1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 2 },
  rowText: { flex: 1, borderBottomWidth: 0 },
  rowTitle: { color: C.text, fontSize: 16, fontWeight: '500', letterSpacing: -0.3 },
  rowSub: { color: C.sub, fontSize: 13, marginTop: 1 },
  rowTrail: { color: C.sub, fontSize: 14, fontVariant: ['tabular-nums'] },
}));
