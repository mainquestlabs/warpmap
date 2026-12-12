// Launch screen: the Warpmap icon with warp streaks rushing past, then it zooms away once the map is ready.
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Icon, PINK } from '../ui';

const NATIVE = Platform.OS !== 'web';
const STREAKS = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * 360 + (i % 3) * 7, d: (i * 173) % 900, len: 50 + ((i * 37) % 60) }));

// one line of light shooting outward from the middle, like jumping to warp speed
function Streak({ angle, delay, len }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: NATIVE }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return (
    <View pointerEvents="none" style={[styles.streakArm, { transform: [{ rotate: `${angle}deg` }] }]}>
      <Animated.View style={[styles.streak, { width: len,
        opacity: v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 0.9, 0.6, 0] }),
        transform: [
          { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [60, 240] }) },
          { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1.4] }) },
        ] }]} />
    </View>
  );
}

function Ring({ delay }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration: 2000, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: NATIVE }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return (
    <Animated.View style={[styles.ring, {
      opacity: v.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.5, 0] }),
      transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.4] }) }],
    }]} />
  );
}

export default function Splash({ ready }) {
  const [fade] = useState(() => new Animated.Value(1));
  const [pop] = useState(() => new Animated.Value(0));
  const [word] = useState(() => new Animated.Value(0));
  const [gone, setGone] = useState(false);

  useEffect(() => {
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, useNativeDriver: NATIVE, speed: 9, bounciness: 11 }),
    ]).start();
    Animated.timing(word, { toValue: 1, duration: 600, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [pop, word]);
  useEffect(() => {
    if (!ready) return;
    Animated.timing(fade, { toValue: 0, duration: 650, delay: 300, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE })
      .start(() => setGone(true));
  }, [ready, fade]);

  if (gone) return null;
  return (
    <Animated.View pointerEvents={ready ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]}>
      <Animated.View style={[styles.center, { transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }] }]}>
        {STREAKS.map((s, i) => <Streak key={i} angle={s.a} delay={s.d} len={s.len} />)}
        <Ring delay={0} />
        <Ring delay={1000} />
        <Animated.View style={{ transform: [{ scale: pop }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '0deg'] }) }] }}>
          <LinearGradient colors={['#ff4f8b', '#ff2d78', '#c3175a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
            <View style={styles.iconShine} />
            <Icon name="location.north.fill" size={52} color="#fff" weight="bold" />
          </LinearGradient>
        </Animated.View>
      </Animated.View>
      <Animated.View style={{ alignItems: 'center', opacity: word, transform: [{ translateY: word.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
        <Text style={styles.logo}>Warpmap</Text>
        <Text style={styles.sub}>{ready ? 'Ready' : 'Finding you…'}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#0a0a0d', alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  center: { alignItems: 'center', justifyContent: 'center', width: 280, height: 280 },
  streakArm: { position: 'absolute', width: 0, height: 0, alignItems: 'flex-start', justifyContent: 'center' },
  streak: { position: 'absolute', height: 2, borderRadius: 1, backgroundColor: '#ffd1e2' },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 1.5, borderColor: PINK },
  icon: { width: 108, height: 108, borderRadius: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    shadowColor: PINK, shadowOpacity: 0.6, shadowRadius: 30, shadowOffset: { width: 0, height: 8 } },
  iconShine: { position: 'absolute', top: 0, left: 0, right: 0, height: 54, backgroundColor: 'rgba(255,255,255,0.14)' },
  logo: { color: '#fff', fontSize: 34, fontWeight: '700', letterSpacing: -0.8, marginTop: -6 },
  sub: { color: 'rgba(235,235,245,0.55)', fontSize: 15, marginTop: 4 },
});
