// Bottom cards: place, route preview, missions (+ editor), places legend, pins, settings, help.
import { useEffect, useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { ActionTile, Appear, C, Card, CatBadge, CloseButton, GradientButton, GREEN, HudButton, Icon, Kicker, PINK, PressScale, RED, ROUNDED, RoundButton, Row, Segmented, haptic, themed, Roll } from '../ui';
import { CATS, MISSION_TYPES, PLACE_CATS, cat, missionType } from '../cats';
import { arrivalClock, distance, formatDistance, formatDuration } from '../geo';

const NATIVE = Platform.OS !== 'web';

export function itemBadge(item, size = 40) {
  if (item.kind === 'mission') {
    const t = missionType(item);
    return <CatBadge colors={t.c} letter={(item.label || item.title || '!').trim()[0]?.toUpperCase() || '!'} size={size} />;
  }
  const k = cat(item.kind);
  return <CatBadge colors={k.c} icon={k.icon} size={size} />;
}

function Header({ kicker, kickerColor, title, sub, badge, onClose, right }) {
  return (
    <View style={ST.s.head}>
      {badge}
      <View style={{ flex: 1 }}>
        <Roll value={title} style={ST.s.title} lines={2} />
        {kicker || sub ? (
          <Text style={ST.s.sub} numberOfLines={1}>
            {kicker ? <Text style={{ color: kickerColor || C.sub }}>{kicker}</Text> : null}
            {kicker && sub ? ' · ' : ''}{sub}
          </Text>
        ) : null}
      </View>
      {right}
      {onClose ? <CloseButton onPress={onClose} /> : null}
    </View>
  );
}

// ---------------- place ----------------
export function PlaceCard({ item, units, here, eta, onClose, onDirections, onDemo, onMission, onSavePin, onDeletePin, onDone, onEdit }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(''); // the card remounts for each place, so this starts fresh
  const d = here ? formatDistance(distance(here, [item.lon, item.lat]), units) : '';
  const k = item.kind === 'mission' ? missionType(item) : cat(item.kind);
  const kicker = item.kind === 'mission' ? `${k.name} mission` : (item.category || k.name);

  if (naming) {
    return (
      <Card>
        <Header kicker="Save pin" title="Name this place" onClose={() => setNaming(false)} />
        <TextInput value={name} onChangeText={setName} autoFocus placeholder="e.g. Gym, Mom's, Parking" placeholderTextColor={C.dim}
          returnKeyType="done" onSubmitEditing={() => onSavePin(name)} maxLength={40} keyboardAppearance={C.scheme} selectionColor={PINK}
          style={ST.s.input} />
        <View style={ST.s.btnRow}>
          <GradientButton icon="star.fill" label="Save pin" grow onPress={() => onSavePin(name)} feedback="success" />
        </View>
      </Card>
    );
  }

  return (
    <Card>
      <Header kicker={kicker} kickerColor={k.c[1]} title={item.label} sub={[item.sub !== kicker ? item.sub : '', d].filter(Boolean).join(' · ')}
        onClose={onClose} />
      <View style={ST.s.tiles}>
        <Appear delay={60} from={14} pop={0.9} style={{ flex: 1 }}><ActionTile primary icon="car.fill" label={eta ? formatDuration(eta.duration) : 'Directions'} onPress={onDirections} feedback="medium" /></Appear>
        <Appear delay={105} from={14} pop={0.9} style={{ flex: 1 }}><ActionTile icon="play.fill" label="Demo" onPress={onDemo} feedback="medium" /></Appear>
        {item.kind === 'mission' ? (
          <>
            <Appear delay={150} from={14} pop={0.9} style={{ flex: 1 }}><ActionTile icon="pencil" label="Edit" onPress={onEdit} /></Appear>
            <Appear delay={195} from={14} pop={0.9} style={{ flex: 1 }}><ActionTile icon="checkmark" label="Done" color={GREEN} onPress={onDone} feedback="success" /></Appear>
          </>
        ) : (
          <>
            <Appear delay={240} from={14} pop={0.9} style={{ flex: 1 }}><ActionTile icon="flag.fill" label="Mission" onPress={onMission} /></Appear>
            {item.kind === 'pin'
              ? <Appear delay={285} from={14} pop={0.9} style={{ flex: 1 }}><ActionTile icon="trash.fill" label="Delete" color={RED} onPress={onDeletePin} feedback="warn" /></Appear>
              : <ActionTile icon="star.fill" label="Save" onPress={() => { setName(item.kind === 'place' && item.id === 'drop' ? '' : item.label); setNaming(true); }} />}
          </>
        )}
      </View>
    </Card>
  );
}

// ---------------- route preview ----------------
function Shimmer({ width, height = 14, style }) {
  const [v] = useState(() => new Animated.Value(0.4));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 650, useNativeDriver: NATIVE }),
      Animated.timing(v, { toValue: 0.4, duration: 650, useNativeDriver: NATIVE }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={[{ width, height, borderRadius: height / 2, backgroundColor: C.line, opacity: v }, style]} />;
}

export function RouteCard({ route, info, units, onStart, onDemo, onClose }) {
  return (
    <Card>
      <Header kicker={route.missionId ? 'Mission' : 'Directions'} title={route.label} onClose={onClose} />
      {info ? (
        <Appear from={8}>
          <View style={ST.s.statRow}>
            <Text style={ST.s.bigStat}>{formatDuration(info.duration)}</Text>
            <Text style={ST.s.statSide}>{formatDistance(info.total, units)}</Text>
          </View>
          <Text style={ST.s.sub}>
            Arrive around {arrivalClock(info.duration)}{info.ok === false ? ' · approximate (no road route found)' : ''}
          </Text>
        </Appear>
      ) : (
        <View style={{ gap: 10, marginTop: 12 }}>
          <Shimmer width={150} height={30} />
          <Shimmer width={200} />
        </View>
      )}
      <View style={ST.s.btnRow}>
        <GradientButton label="Go" height={52} grow onPress={onStart} color={GREEN} />
        <HudButton icon="play.fill" label="Demo" height={52} onPress={onDemo} feedback="medium" />
      </View>
    </Card>
  );
}

// ---------------- missions ----------------
export function MissionsCard({ maxH = 300, items, units, here, onClose, onSelect, onDone, onSync, onHelp, onDemo, onPlace, onNew, onEdit }) {
  return (
    <Card style={{ paddingBottom: 10 }}>
      <Header kicker="Missions" title={items.length ? `${items.length} to do` : 'No missions'} onClose={onClose}
        badge={<Appear from={0} pop={0.5} spin={-30}><CatBadge colors={CATS.mission.c} icon="flag.fill" size={44} /></Appear>} />
      <View style={ST.s.btnRow}>
        <GradientButton icon="plus" label="New mission" height={46} grow onPress={onNew} />
        <HudButton icon="arrow.clockwise" label="Sync" height={46} onPress={onSync} />
      </View>
      <ScrollView style={{ maxHeight: Math.min(300, maxH - 60), marginTop: 8 }} showsVerticalScrollIndicator={false}>
        {items.length === 0 ? (
          <View style={ST.s.empty}>
            <Text style={ST.s.emptyText}>Make your own with New mission, or bring in your Reminders with Sync.</Text>
            <HudButton label="How does Sync work?" height={40} onPress={onHelp} />
          </View>
        ) : items.map((m, i) => (
          <Appear key={m.id} delay={Math.min(i, 8) * 35} from={12}>
            <Row badge={<CatBadge colors={missionType(m).c} letter={m.title.trim()[0]?.toUpperCase() || '!'} size={38} />}
              title={m.title}
              sub={m.at ? `${m.at.how === 'nearest' ? 'Nearest · ' : ''}${m.at.label}` : m.place ? `Can't find "${m.place}" nearby` : 'No place yet · tap the pin to set one'}
              trailing={m.at && here ? formatDistance(distance(here, [m.at.lon, m.at.lat]), units) : null}
              onPress={() => (m.at ? onSelect({ id: m.id, kind: 'mission', type: m.type, grocery: m.grocery, label: m.title, sub: m.at.label, lon: m.at.lon, lat: m.at.lat }) : onEdit(m))}
              onLongPress={() => onEdit(m)}
              right={
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {m.at
                    ? <RoundButton icon="play.fill" size={38} iconSize={14} color={PINK} onPress={() => onDemo(m)} accessibilityLabel="Demo drive" />
                    : <RoundButton icon="mappin.and.ellipse" size={38} iconSize={15} color={PINK} onPress={() => onPlace(m)} accessibilityLabel="Set where this happens" />}
                  <RoundButton icon="checkmark" size={38} iconSize={15} color={GREEN} onPress={() => onDone(m.id)} accessibilityLabel="Done" feedback="success" />
                </View>
              } />
          </Appear>
        ))}
      </ScrollView>
    </Card>
  );
}

// draft: { id?, title, type, where: 'nearest'|'map'|'here'|'place'|'none', spot? }
export function MissionEditor({ draft: start, onSave, onDelete, onClose }) {
  const [title, setTitle] = useState(start.title || '');
  const [type, setType] = useState(start.type || 'errand');
  const [where, setWhere] = useState(start.where || (start.spot ? 'place' : start.type === 'shop' ? 'nearest' : 'map'));
  const options = [
    ...(start.spot ? [{ key: 'place', label: start.spot.label?.slice(0, 18) || 'This place', icon: 'mappin' }] : []),
    ...(type === 'shop' ? [{ key: 'nearest', label: 'Nearest store', icon: 'cart.fill' }] : []),
    { key: 'map', label: 'Pick on map', icon: 'mappin.and.ellipse' },
    { key: 'here', label: 'Right here', icon: 'location.fill' },
    { key: 'none', label: 'Anywhere', icon: 'checklist' },
  ];
  const whereOk = options.some(o => o.key === where) ? where : options[0].key;
  const ready = title.trim().length > 0;
  return (
    <Card>
      <Header kicker={start.id ? 'Edit mission' : 'New mission'} title={title.trim() || 'What needs doing?'}
        badge={<CatBadge colors={MISSION_TYPES[type].c} letter={title.trim()[0]?.toUpperCase() || '?'} size={44} />} onClose={onClose} />
      <TextInput value={title} onChangeText={setTitle} autoFocus={!start.id} placeholder="e.g. Pick up the dry cleaning" placeholderTextColor={C.dim}
        maxLength={60} keyboardAppearance={C.scheme} selectionColor={PINK} returnKeyType="done" style={ST.s.input} />
      <Text style={ST.s.section}>TYPE</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
        {Object.entries(MISSION_TYPES).map(([key, t]) => (
          <HudButton key={key} icon={t.icon} label={t.name} height={40} active={type === key} color={t.c[0]}
            onPress={() => { setType(key); if (key === 'shop' && where === 'map' && !start.spot) setWhere('nearest'); }} feedback="select" />
        ))}
      </ScrollView>
      <Text style={ST.s.section}>WHERE</Text>
      <View style={ST.s.whereGrid}>
        {options.map(o => (
          <HudButton key={o.key} icon={o.icon} label={o.label} height={40} active={whereOk === o.key} onPress={() => setWhere(o.key)} feedback="select" />
        ))}
      </View>
      <View style={ST.s.btnRow}>
        <GradientButton icon="checkmark" label={start.id ? 'Save' : 'Add mission'} grow
          onPress={() => (ready ? onSave({ ...start, title: title.trim(), type, where: whereOk }) : haptic.warn())} feedback={ready ? 'success' : null} />
        {start.id ? <HudButton icon="trash.fill" label="Delete" color={RED} onPress={onDelete} feedback="warn" /> : null}
      </View>
    </Card>
  );
}

// ---------------- places legend + lists ----------------
export function PlacesCard({ maxH = 330, category, counts, items, units, here, onPickCat, onBack, onSelect, onClose, onRefresh }) {
  if (!category) {
    const total = PLACE_CATS.reduce((n, k) => n + (counts[k] || 0), 0);
    return (
      <Card style={{ paddingBottom: 12 }}>
        <Header kicker="Places" title="Around you" sub={total ? `${total} spots on the map near you` : 'Move the map a little to load places'}
          onClose={onClose} right={<RoundButton icon="arrow.clockwise" size={38} iconSize={15} onPress={onRefresh} accessibilityLabel="Reload places" />} />
        <ScrollView style={{ maxHeight: maxH }} showsVerticalScrollIndicator={false}>
        <View style={ST.s.legend}>
          {PLACE_CATS.map((k, i) => (
            <Appear key={k} delay={40 + i * 30} from={14} pop={0.85} style={ST.s.legendCell}>
              <PressScale onPress={() => onPickCat(k)} scaleTo={0.94} feedback="select" accessibilityLabel={CATS[k].plural}>
                <View style={ST.s.legendItem}>
                  <CatBadge colors={CATS[k].c} icon={CATS[k].icon} size={40} />
                  <Text style={ST.s.legendName} numberOfLines={1}>{CATS[k].plural}</Text>
                  <Roll value={counts[k] || 0} style={ST.s.legendCount} />
                </View>
              </PressScale>
            </Appear>
          ))}
        </View>
        </ScrollView>
      </Card>
    );
  }
  const k = CATS[category];
  return (
    <Card style={{ paddingBottom: 8 }}>
      <View style={ST.s.head}>
        <RoundButton icon="chevron.left" size={38} iconSize={15} onPress={onBack} accessibilityLabel="Back to places" />
        <CatBadge colors={k.c} icon={k.icon} size={40} />
        <View style={{ flex: 1 }}>
          <Kicker color={k.c[0]}>Places</Kicker>
          <Text style={ST.s.title} numberOfLines={1}>{k.plural}</Text>
        </View>
        <RoundButton icon="xmark" size={38} iconSize={14} onPress={onClose} accessibilityLabel="Close" />
      </View>
      <ScrollView style={{ maxHeight: Math.min(330, maxH), marginTop: 6 }} showsVerticalScrollIndicator={false}>
        {items.length === 0 ? (
          <View style={ST.s.empty}>
            <Text style={ST.s.emptyText}>None loaded near you yet. Move or zoom the map around your area, then come back.</Text>
          </View>
        ) : items.map((x, i) => (
          <Appear key={x.id} delay={Math.min(i, 8) * 28} from={12}>
            <Row badge={<CatBadge colors={k.c} icon={k.icon} size={36} />} title={x.label} sub={x.sub || k.name}
              trailing={here ? formatDistance(x.d, units) : null} onPress={() => onSelect(x)} />
          </Appear>
        ))}
      </ScrollView>
    </Card>
  );
}

export function PinsCard({ maxH = 320, items, units, here, onSelect, onClose }) {
  return (
    <Card style={{ paddingBottom: 8 }}>
      <Header kicker="Pins" kickerColor="#ffd75e" title={items.length ? `${items.length} saved` : 'No pins yet'}
        badge={<Appear from={0} pop={0.5} spin={-30}><CatBadge colors={CATS.pin.c} icon="star.fill" size={44} /></Appear>} onClose={onClose} />
      <ScrollView style={{ maxHeight: Math.min(320, maxH), marginTop: 6 }} showsVerticalScrollIndicator={false}>
        {items.length === 0 ? (
          <View style={ST.s.empty}>
            <Text style={ST.s.emptyText}>Press and hold anywhere on the map to drop a pin, or tap Save on any place.</Text>
          </View>
        ) : items.map((x, i) => (
          <Appear key={x.id} delay={Math.min(i, 8) * 28} from={12}>
            <Row badge={<CatBadge colors={CATS.pin.c} icon="star.fill" size={36} />} title={x.label} sub="Saved pin"
              trailing={here ? formatDistance(x.d, units) : null} onPress={() => onSelect(x)} />
          </Appear>
        ))}
      </ScrollView>
    </Card>
  );
}

// ---------------- settings ----------------
function SwitchRow({ icon, title, sub, value, onChange }) {
  return (
    <View style={ST.s.setRow}>
      <View style={ST.s.setIcon}><Icon name={icon} size={16} color={C.text} /></View>
      <View style={{ flex: 1 }}>
        <Text style={ST.s.setTitle}>{title}</Text>
        {sub ? <Text style={ST.s.setSub}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={v => { haptic.select(); onChange(v); }} trackColor={{ true: PINK, false: C.line }} thumbColor="#ffffff" ios_backgroundColor={C.line} />
    </View>
  );
}

export function SettingsCard({ maxH = 460, prefs, setPref, onClose, onHelp, onCar }) {
  return (
    <Card style={{ paddingBottom: 6 }}>
      <Header kicker="Warpmap" title="Settings" onClose={onClose} />
      <ScrollView style={{ maxHeight: Math.min(460, maxH) }} showsVerticalScrollIndicator={false}>
        <Appear from={14} pop={0.96}>
        <PressScale onPress={onCar} scaleTo={0.97} feedback="medium" accessibilityLabel="CarPlay preview">
          <View style={ST.s.carRow}>
            <CatBadge colors={['#5ee7ff', '#2d6bff']} icon="car.fill" size={42} />
            <View style={{ flex: 1 }}>
              <Text style={ST.s.setTitle}>CarPlay preview</Text>
              <Text style={ST.s.setSub}>See Warpmap on a car screen (turns the phone sideways)</Text>
            </View>
            <Icon name="chevron.right" size={15} color={C.sub} />
          </View>
        </PressScale>
        </Appear>

        <Appear delay={60} from={14}>
        <Text style={ST.s.section}>LOOK</Text>
        <Segmented value={prefs.themePref} onChange={v => setPref('themePref', v)}
          options={[{ value: 'auto', label: 'Auto' }, { value: 'day', label: 'Day', icon: 'sun.max.fill' }, { value: 'night', label: 'Night', icon: 'moon.fill' }]} />
        <SwitchRow icon="view.3d" title="3D buildings" sub="Tall buildings that rise as you zoom in" value={prefs.buildings} onChange={v => setPref('buildings', v)} />
        <SwitchRow icon="bolt.fill" title="Battery saver" sub="Lower resolution, fewer effects" value={prefs.saver} onChange={v => setPref('saver', v)} />
        </Appear>
        <Appear delay={120} from={14}>

        <Text style={ST.s.section}>DRIVING</Text>
        <Segmented value={prefs.units} onChange={v => setPref('units', v)}
          options={[{ value: 'mi', label: 'Miles' }, { value: 'km', label: 'Kilometers' }]} />
        <SwitchRow icon="speaker.wave.2.fill" title="Voice directions" sub="Speaks each turn" value={prefs.voice} onChange={v => setPref('voice', v)} />
        </Appear>
        <Appear delay={180} from={14}>

        <Text style={ST.s.section}>DEMO DRIVE SPEED</Text>
        <Segmented value={prefs.demoSpeed} onChange={v => setPref('demoSpeed', v)}
          options={[{ value: 9, label: 'Chill' }, { value: 15, label: 'Normal' }, { value: 26, label: 'Fast' }]} />
        </Appear>

        <PressScale onPress={onHelp} scaleTo={0.97} feedback="select">
          <View style={[ST.s.setRow, { marginTop: 14 }]}>
            <View style={ST.s.setIcon}><Icon name="flag.fill" size={16} color={PINK} /></View>
            <Text style={[ST.s.setTitle, { flex: 1 }]}>Sync Reminders as missions</Text>
            <Icon name="chevron.right" size={15} color={C.sub} />
          </View>
        </PressScale>
        <Text style={ST.s.credit}>Map data © OpenStreetMap contributors · OpenFreeMap · OSRM · Photon · Open-Meteo</Text>
      </ScrollView>
    </Card>
  );
}

export function HelpCard({ maxH = 400, onClose }) {
  const steps = [
    'In the Shortcuts app, tap + and name it "Warpmap Missions".',
    'Add "Find Reminders" and set the filter to Is Not Completed.',
    'Add "Repeat with Each". Inside it, add "Text":  Repeat Item › Title | Repeat Item › Notes',
    'After "End Repeat", add "Combine Text" (New Lines).',
    'Add "Copy to Clipboard".',
    'Add "Open App" and choose Expo Go.',
  ];
  return (
    <Card>
      <Header kicker="Missions" title="Sync your Reminders" onClose={onClose} />
      <ScrollView style={{ maxHeight: Math.min(400, maxH) }} showsVerticalScrollIndicator={false}>
        {steps.map((s, i) => (
          <Appear key={i} delay={i * 45} from={10}>
            <View style={ST.s.step}>
              <View style={ST.s.stepNum}><Text style={ST.s.stepNumText}>{i + 1}</Text></View>
              <Text style={ST.s.stepText}>{s}</Text>
            </View>
          </Appear>
        ))}
        <Text style={ST.s.tip}>
          {'Run it (or say “Hey Siri, Warpmap Missions”), then tap Sync in Missions. “Buy milk” goes to the nearest supermarket. '
            + 'Add “@ Lidl” to aim at a store by name, or “@ 12 Main St” in the notes for an address. Missions you make in Warpmap are never touched by Sync.'}
        </Text>
      </ScrollView>
    </Card>
  );
}

export function LocationCard({ onSettings, onDemo, web }) {
  return (
    <Card>
      <Header title="Location is off" badge={<CatBadge colors={['#5aa6ff', '#1d67d6']} icon="location.fill" size={44} />} />
      <Text style={[ST.s.sub, { marginTop: 10 }]}>Warpmap needs your location to guide you. You can still explore, or take a demo drive around Miami Beach.</Text>
      <View style={ST.s.btnRow}>
        <GradientButton icon="play.fill" label="Demo drive" grow onPress={onDemo} />
        <HudButton icon={web ? 'location.fill' : 'gearshape.fill'} label={web ? 'Turn on' : 'Settings'} onPress={onSettings} />
      </View>
    </Card>
  );
}

const ST = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { color: C.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.6 },
  sub: { color: C.sub, fontSize: 15, marginTop: 2, letterSpacing: -0.2 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 16 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' },
  input: { height: 52, borderRadius: 16, paddingHorizontal: 16, fontSize: 17, fontWeight: '400', marginTop: 14, color: C.text,
    backgroundColor: C.fill, position: 'relative', zIndex: 1 },
  statRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 12 },
  bigStat: { color: C.text, fontSize: 38, fontWeight: '700', letterSpacing: -1, fontFamily: ROUNDED },
  statSide: { color: C.sub, fontSize: 18, fontWeight: '600', fontFamily: ROUNDED },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 18, paddingHorizontal: 10 },
  emptyText: { color: C.sub, fontSize: 15, fontWeight: '500', textAlign: 'center', lineHeight: 21 },
  section: { color: C.sub, fontSize: 13, fontWeight: '600', letterSpacing: 0.4, marginTop: 18, marginBottom: 8, textTransform: 'uppercase' },
  whereGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, marginHorizontal: -4 },
  legendCell: { width: '33.33%', padding: 4 },
  legendItem: { alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 16, backgroundColor: C.fill },
  legendName: { color: C.text, fontSize: 14, fontWeight: '600', letterSpacing: -0.2 },
  legendCount: { color: C.sub, fontSize: 13, fontWeight: '500', marginTop: -4, fontVariant: ['tabular-nums'] },
  carRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginTop: 14, borderRadius: 18, backgroundColor: 'rgba(61,155,255,0.12)',
    borderWidth: 1, borderColor: 'rgba(94,231,255,0.35)' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, marginTop: 10 },
  setIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.faint },
  setTitle: { color: C.text, fontSize: 16, fontWeight: '600' },
  setSub: { color: C.sub, fontSize: 13, fontWeight: '500', marginTop: 1 },
  credit: { color: C.dim, fontSize: 11, marginTop: 14, marginBottom: 8 },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 8 },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { color: '#fff', fontWeight: '700', fontSize: 13, fontFamily: ROUNDED },
  stepText: { color: C.text, flex: 1, fontSize: 15, fontWeight: '600', lineHeight: 21 },
  tip: { color: C.sub, fontSize: 14, fontWeight: '500', lineHeight: 20, marginTop: 8 },
}));
