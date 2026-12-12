// End-of-drive screen (our own design): a big title with a spark burst, then trip stats.
// Centered on screen so it never gets cut off at the bottom.
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, GradientButton, HudButton, Panel, PINK, ROUNDED, themed } from '../ui';
import { formatDistance } from '../geo';

const NATIVE = Platform.OS !== 'web';
const SPARKS = 16;

function Spark({ i, go }) {
  const angle = (i / SPARKS) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1);
  const reach = 110 + (i % 4) * 28;
  return (
    <Animated.View pointerEvents="none" style={[ST.s.spark, {
      backgroundColor: i % 3 === 0 ? '#ffd36b' : i % 3 === 1 ? PINK : '#ff7a45',
      opacity: go.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
      transform: [
        { translateX: go.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * reach] }) },
        { translateY: go.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * reach * 0.6] }) },
        { scale: go.interpolate({ inputRange: [0, 1], outputRange: [1.2, 0.3] }) },
      ],
    }]} />
  );
}

function Stat({ label, value }) {
  return (
    <View style={ST.s.stat}>
      <Text style={ST.s.statLabel}>{label}</Text>
      <Text style={ST.s.statValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const clock = s => { const m = Math.floor(s / 60), r = Math.round(s % 60); return `${m}:${String(r).padStart(2, '0')}`; };

export default function TripSummary({ mission, label, trip, units, onDone, onNotYet }) {
  const { width } = useWindowDimensions();
  const [dim] = useState(() => new Animated.Value(0));
  const [band] = useState(() => new Animated.Value(0));
  const [word] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));
  const [card] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const anim = Animated.sequence([
      Animated.timing(dim, { toValue: 1, duration: 220, useNativeDriver: NATIVE }),
      Animated.timing(band, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
      Animated.parallel([
        Animated.spring(word, { toValue: 1, useNativeDriver: NATIVE, speed: 10, bounciness: 10 }),
        Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
      ]),
      Animated.spring(card, { toValue: 1, useNativeDriver: NATIVE, speed: 13, bounciness: 7 }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [dim, band, word, burst, card]);

  const t = trip || { dist: 0, secs: 0, top: 0 };
  const k = units === 'km' ? 3.6 : 2.237, unit = units === 'km' ? 'km/h' : 'mph';
  const avg = t.secs > 5 ? (t.dist / t.secs) * k : 0;
  const w = Math.min(width - 32, 380);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, ST.s.wrap, { opacity: dim }]}>
      <View style={ST.s.titleBlock} pointerEvents="none">
        <Animated.View style={[ST.s.band, { transform: [{ scaleX: band }] }]}>
          <LinearGradient colors={['rgba(255,79,163,0)', 'rgba(255,79,163,0.9)', 'rgba(255,122,69,0.9)', 'rgba(255,122,69,0)']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={ST.s.bandLine} />
          <View style={ST.s.bandFill} />
          <LinearGradient colors={['rgba(255,79,163,0)', 'rgba(255,79,163,0.9)', 'rgba(255,122,69,0.9)', 'rgba(255,122,69,0)']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={ST.s.bandLine} />
        </Animated.View>
        <View style={ST.s.sparkHub}>
          {Array.from({ length: SPARKS }, (_, i) => <Spark key={i} i={i} go={burst} />)}
        </View>
        <Animated.View style={{ alignItems: 'center', opacity: word, transform: [{ scale: word.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }] }}>
          <Text style={ST.s.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{mission ? 'MISSION COMPLETE' : 'ARRIVED'}</Text>
          {label ? <Text style={ST.s.label} numberOfLines={1}>{label}</Text> : null}
        </Animated.View>
      </View>

      <Animated.View style={{ width: w, opacity: card, transform: [{ translateY: card.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}>
        <Panel radius={28} strong style={ST.s.card}>
          <View style={ST.s.grid}>
            <Stat label="DISTANCE" value={formatDistance(t.dist, units) || '0 ft'} />
            <Stat label="TIME" value={clock(t.secs)} />
            <Stat label="TOP SPEED" value={`${Math.round(t.top * k)} ${unit}`} />
            <Stat label="AVERAGE" value={`${Math.round(avg)} ${unit}`} />
          </View>
          <View style={ST.s.btnRow}>
            {mission ? (
              <>
                <GradientButton icon="checkmark" label="Mark done" grow onPress={onDone} feedback="success" />
                <HudButton label="Not yet" height={56} onPress={onNotYet} />
              </>
            ) : (
              <GradientButton icon="flag.checkered" label="Done" grow onPress={onDone} feedback="success" />
            )}
          </View>
        </Panel>
      </Animated.View>
    </Animated.View>
  );
}

const ST = themed(() => StyleSheet.create({
  wrap: { backgroundColor: 'rgba(5,6,12,0.55)', alignItems: 'center', justifyContent: 'center', zIndex: 40, paddingHorizontal: 16 },
  titleBlock: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', height: 150, marginBottom: 18 },
  band: { position: 'absolute', left: -16, right: -16, height: 120, justifyContent: 'space-between' },
  bandLine: { height: 2 },
  bandFill: { flex: 1, backgroundColor: 'rgba(8,10,18,0.78)' },
  sparkHub: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  title: { color: '#fff', fontSize: 34, fontWeight: '700', letterSpacing: 1.5, fontFamily: ROUNDED, paddingHorizontal: 12, maxWidth: '100%',
    textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 } },
  label: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 4, paddingHorizontal: 24, opacity: 0.92 },
  card: { padding: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { width: '48.5%', flexGrow: 1, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: C.faint, borderWidth: 1, borderColor: C.line },
  statLabel: { color: C.dim, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.4 },
  statValue: { color: C.text, fontSize: 24, fontWeight: '700', fontFamily: ROUNDED, letterSpacing: -0.5, marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 14, alignItems: 'center' },
}));
