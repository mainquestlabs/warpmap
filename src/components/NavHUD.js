// Driving HUD, Apple Maps style: guidance banner, current-street pill, trip bar, speed badge.
import { StyleSheet, Text, View } from 'react-native';
import { Appear, C, Icon, PINK, Panel, PressScale, RED, themed, Roll, SwapIcon } from '../ui';
import { arrivalClock, formatDistance } from '../geo';

export const TURN_ICON = {
  left: 'arrow.turn.up.left', right: 'arrow.turn.up.right', slightLeft: 'arrow.up.left', slightRight: 'arrow.up.right',
  sharpLeft: 'arrow.turn.up.left', sharpRight: 'arrow.turn.up.right', uturn: 'arrow.uturn.down', straight: 'arrow.up',
  merge: 'arrow.triangle.merge', roundabout: 'arrow.triangle.turn.up.right.circle', arrive: 'flag.checkered',
};

// "Turn right onto 5th Street" -> big "5th Street", small "Turn right"
const split = st => {
  if (!st) return { big: 'Finding the best route…', small: '' };
  if (st.street) return { big: st.street, small: st.text.replace(` onto ${st.street}`, '') };
  return { big: st.text, small: '' };
};

export function TurnCard({ nav, units, arrivedLabel, compact }) {
  const st = arrivedLabel != null ? { id: 'arrived', icon: 'arrive', text: 'Arrived', street: arrivedLabel || 'Your destination', dist: 0 } : nav?.step;
  const { big, small } = split(st);
  return (
    <View>
      <Panel radius={24} strong blur style={ST.s.banner}>
        <SwapIcon name={TURN_ICON[st?.icon] || 'arrow.up'} size={compact ? 38 : 46} color={C.text} weight="bold" />
        <Appear key={st ? st.id : 'none'} from={0} x={18} style={{ flex: 1 }}>
          <Roll style={[ST.s.dist, compact && { fontSize: 28 }]}
            value={arrivedLabel != null ? 'Arrived' : st ? formatDistance(st.dist, units) : '—'} />
          <Text style={[ST.s.street, compact && { fontSize: 18 }]} numberOfLines={2}>{big}</Text>
          {small && arrivedLabel == null ? <Text style={ST.s.how} numberOfLines={1}>{small}</Text> : null}
        </Appear>
      </Panel>
      {nav?.then && arrivedLabel == null ? (
        <Appear key={'then' + (st ? st.id : '')} from={-6} style={{ alignSelf: 'flex-start' }}>
          <Panel radius={14} style={ST.s.then}>
            <Text style={ST.s.thenText}>Then</Text>
            <Icon name={TURN_ICON[nav.then.icon] || 'arrow.up'} size={16} color={C.text} weight="bold" />
          </Panel>
        </Appear>
      ) : null}
    </View>
  );
}

// the road you're on, in a small pill
export function StreetLabel({ where }) {
  if (!where?.street) return null;
  return (
    <Appear key={where.street} from={6} pointerEvents="none" style={{ alignItems: 'center' }}>
      <Panel radius={16} style={ST.s.streetPill}>
        <Text style={ST.s.streetText} numberOfLines={1}>{where.street}</Text>
      </Panel>
    </Appear>
  );
}

function Stat({ value, label }) {
  return (
    <View style={ST.s.stat}>
      <Roll value={value} style={ST.s.statValue} />
      <Text style={ST.s.statLabel}>{label}</Text>
    </View>
  );
}

export function NavBar({ nav, units, onEnd }) {
  const mins = nav ? Math.max(1, Math.round(nav.eta / 60)) : null;
  const d = nav ? formatDistance(nav.remaining, units).split(' ') : null;
  return (
    <Panel radius={30} strong blur style={ST.s.bar}>
      <Stat value={nav ? arrivalClock(nav.eta).replace(/\s?[AP]M$/i, '') : '--:--'} label="arrival" />
      <Stat value={mins ?? '--'} label="min" />
      <Stat value={d ? d[0] : '--'} label={d ? d[1] : units} />
      <PressScale onPress={onEnd} feedback="medium" accessibilityLabel="End route">
        <View style={ST.s.end}><Text style={ST.s.endText}>End</Text></View>
      </PressScale>
    </Panel>
  );
}

export function SpeedBubble({ speed, units, demo }) {
  const v = Math.max(0, Math.round((speed || 0) * (units === 'km' ? 3.6 : 2.237)));
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Panel radius={30} strong style={ST.s.speed}>
        <Roll value={v} style={ST.s.speedNum} />
        <Text style={ST.s.speedUnit}>{units === 'km' ? 'km/h' : 'mph'}</Text>
      </Panel>
      {demo ? <Appear from={0} pop={0.4} style={ST.s.demo}><Text style={ST.s.demoText}>Demo</Text></Appear> : null}
    </View>
  );
}

const ST = themed(() => StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, paddingHorizontal: 18 },
  dist: { color: C.text, fontSize: 32, fontWeight: '700', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  street: { color: C.text, fontSize: 22, fontWeight: '600', letterSpacing: -0.5, marginTop: -2 },
  how: { color: C.sub, fontSize: 15, marginTop: 2 },
  then: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, marginTop: 8, marginLeft: 8 },
  thenText: { color: C.sub, fontSize: 14, fontWeight: '500' },
  streetPill: { paddingHorizontal: 14, paddingVertical: 8, maxWidth: 240 },
  streetText: { color: C.text, fontSize: 15, fontWeight: '600', letterSpacing: -0.2 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingLeft: 20, paddingRight: 12, gap: 6 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: C.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  statLabel: { color: C.sub, fontSize: 13, marginTop: -1 },
  end: { height: 46, paddingHorizontal: 24, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: RED },
  endText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  speed: { width: 60, height: 60, alignItems: 'center', justifyContent: 'center' },
  speedNum: { color: C.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.5, fontVariant: ['tabular-nums'], marginBottom: -3 },
  speedUnit: { color: C.sub, fontSize: 11 },
  demo: { backgroundColor: PINK, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  demoText: { color: '#fff', fontWeight: '600', fontSize: 11 },
}));
