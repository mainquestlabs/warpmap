// Main Quest Labs studio intro: plays once at launch, before the app's own splash.
// Self-contained on purpose, so it can be copied into every Main Quest Labs app as is.
// Needs: react-native-svg, expo-linear-gradient, expo-haptics (all in Expo Go).
//
//   <StudioIntro onDone={() => setIntroDone(true)} />
//
// Sequence (about 2.6 s, tap anywhere to skip):
//   the M draws itself as a mountain trail -> the flag is planted on the summit (with a tap of haptics)
//   -> a sparkle pops -> the glow blooms behind -> "Main Quest Labs" rises in -> everything zooms past the camera.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

const NATIVE = Platform.OS !== 'web';
const AnimatedPath = Animated.createAnimatedComponent(Path);

// the logo, in the same 1024 grid as the app icon (see the brand folder)
const TRAIL = 'M251.6 721 L392.4 446.5 L498 606.6 L619.4 377.8 L744.4 721';
const TRAIL_LEN = 1130;
const POLE = 'M619.4 377.8 L619.4 242.3';
const PENNANT = '619.4,237 742.6,275.8 619.4,318';
const VIEW = '180 200 660 600';
const SIZE = 150;

export const BRAND = { name: 'Main Quest Labs', colors: ['#2e1270', '#8c22d6', '#ff2d78'] };

const tap = () => { try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid).catch(() => {}); } catch {} };

export default function StudioIntro({ onDone }) {
  const [draw] = useState(() => new Animated.Value(0));   // the M trail drawing in
  const [pole] = useState(() => new Animated.Value(0));   // flag going up
  const [spark] = useState(() => new Animated.Value(0));
  const [glow] = useState(() => new Animated.Value(0));
  const [word] = useState(() => new Animated.Value(0));
  const [out] = useState(() => new Animated.Value(0));    // exit zoom
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    Animated.timing(out, { toValue: 1, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE })
      .start(() => onDone?.());
  };
  const finishRef = useRef(finish);
  useEffect(() => { finishRef.current = finish; });

  useEffect(() => {
    let alive = true;
    let anim;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then(reduce => {
      if (!alive) return;
      if (reduce) { // still show the logo, just without the motion
        [draw, pole, spark, glow, word].forEach(v => v.setValue(1));
        setTimeout(() => finishRef.current(), 900);
        return;
      }
      anim = Animated.sequence([
        Animated.parallel([
          Animated.timing(draw, { toValue: 1, duration: 760, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
          Animated.timing(glow, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
        ]),
        // the flag springs up; the sparkle and the name follow right behind it (no waiting for the bounce to settle)
        Animated.parallel([
          Animated.spring(pole, { toValue: 1, speed: 14, bounciness: 12, useNativeDriver: NATIVE }),
          Animated.sequence([
            Animated.delay(160),
            Animated.parallel([
              Animated.spring(spark, { toValue: 1, speed: 10, bounciness: 14, useNativeDriver: NATIVE }),
              Animated.timing(word, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
            ]),
            Animated.delay(700),
          ]),
        ]),
      ]);
      setTimeout(tap, 820); // the flag hits the summit
      anim.start(({ finished: ok }) => { if (ok) finishRef.current(); });
    });
    return () => { alive = false; anim?.stop(); };
  }, [draw, pole, spark, glow, word]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => finishRef.current()} accessibilityRole="button" accessibilityLabel="Skip intro">
        <View style={styles.center}>
          <Animated.View style={{ alignItems: 'center', transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }}>
            <View style={styles.stage}>
              {/* glow blooming behind the mark */}
              <Animated.View style={[styles.glow, {
                opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
                transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
              }]}>
                <LinearGradient colors={BRAND.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.glowFill} />
              </Animated.View>

              <Svg width={SIZE} height={SIZE * (600 / 660)} viewBox={VIEW} style={styles.svg}>
                <AnimatedPath d={TRAIL} stroke="#fff" strokeWidth={84} strokeLinecap="round" strokeLinejoin="round" fill="none"
                  strokeDasharray={`${TRAIL_LEN} ${TRAIL_LEN}`}
                  strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [TRAIL_LEN, 0] })} />
              </Svg>

              {/* flag: drawn in its own layer so it can spring up from the summit */}
              <Animated.View style={[styles.svg, {
                opacity: pole.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { translateY: pole.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
                  { scale: pole.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) },
                ],
              }]}>
                <Svg width={SIZE} height={SIZE * (600 / 660)} viewBox={VIEW}>
                  <Path d={POLE} stroke="#fff" strokeWidth={35} strokeLinecap="round" />
                  <Polygon points={PENNANT} fill="#fff" />
                </Svg>
              </Animated.View>

              <Animated.View style={[styles.spark, {
                opacity: spark,
                transform: [
                  { scale: spark.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) },
                  { rotate: spark.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
                ],
              }]}>
                <Svg width={22} height={22} viewBox="-34 -34 68 68">
                  <Polygon points="0,-34 9,-9 34,0 9,9 0,34 -9,9 -34,0 -9,-9" fill="#ffe6f5" />
                </Svg>
              </Animated.View>
            </View>

            <Animated.View style={{ alignItems: 'center', opacity: word,
              transform: [{ translateY: word.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
              <Text style={styles.name}>{BRAND.name}</Text>
              <Text style={styles.presents}>presents</Text>
            </Animated.View>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#08070c', zIndex: 60 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stage: { width: 240, height: 240, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 210, height: 210, borderRadius: 105, overflow: 'hidden',
    shadowColor: '#ff2d78', shadowOpacity: 0.55, shadowRadius: 40, shadowOffset: { width: 0, height: 0 } },
  glowFill: { flex: 1, borderRadius: 105 },
  svg: { position: 'absolute' },
  // sits just right of the flag, matching the logo
  spark: { position: 'absolute', left: 120 + SIZE * ((776 - 180) / 660 - 0.5) - 11, top: 120 + SIZE * (600 / 660) * ((351 - 200) / 600 - 0.5) - 11 },
  name: { color: '#fff', fontSize: 26, fontWeight: '700', letterSpacing: -0.5, marginTop: 10 },
  presents: { color: 'rgba(235,235,245,0.55)', fontSize: 14, fontWeight: '500', letterSpacing: 3, marginTop: 4, textTransform: 'uppercase' },
});
