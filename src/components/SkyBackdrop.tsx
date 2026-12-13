import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, DeviceEventEmitter, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';
import { SkyIllustration } from './SkyIllustration';

/**
 * Time-of-day sky for the dashboard clock card.
 *
 * `SkyBackdrop` paints a living background (clouds, stars, birds,
 * shooting stars) behind the card content, and `Celestial` replaces the
 * static sun/moon icon with a tappable one: tapping it in the morning or
 * day releases a flock of birds, at night or midnight a shooting star.
 */

export type SkyPhase = 'morning' | 'day' | 'night' | 'midnight';

export function getSkyPhase(hour: number): SkyPhase {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'day';
  if (hour >= 18) return 'night';
  return 'midnight';
}

export const SKY_GRADIENTS: Record<SkyPhase, [string, string, string]> = {
  morning: ['#3B2A7A', '#5B3FA8', '#7A5AC0'],
  day: ['#1E40AF', '#3730A3', '#4F46E5'],
  night: ['#1E1B4B', '#312E81', '#3730A3'],
  midnight: ['#020617', '#131042', '#1E1B4B'],
};

const FLOURISH = 'SKY_FLOURISH';

// Deterministic pseudo-random star field
function starField(count: number, seed: number) {
  const stars = [];
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < count; i++) {
    stars.push({
      x: 8 + rand() * 84,          // % of width
      y: 5 + rand() * 32,          // % of height (above the skyline)
      r: 0.8 + rand() * 1.1,
      dur: 900 + Math.round(rand() * 1600),
    });
  }
  return stars;
}

function Star({ x, y, r, dur }: { x: number; y: number; r: number; dur: number }) {
  const tw = useRef(new Animated.Value(Math.random())).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(tw, { toValue: 1, duration: dur, useNativeDriver: false }),
        Animated.timing(tw, { toValue: 0, duration: dur, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        width: r * 2.6,
        height: r * 2.6,
        borderRadius: r * 1.3,
        backgroundColor: '#FFFFFF',
        opacity: tw.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.9] }),
      }}
    />
  );
}

function Cloud({ top, size, duration, delay, opacity }: { top: number; size: number; duration: number; delay: number; opacity: number }) {
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(drift, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: `${top}%`,
        left: 0,
        opacity,
        transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-size * 2, 420] }) }],
      }}
    >
      <Svg width={size * 2} height={size * 0.9} viewBox="0 0 60 26">
        <Ellipse cx={22} cy={17} rx={20} ry={8} fill="#FFFFFF" />
        <Ellipse cx={38} cy={13} rx={14} ry={9} fill="#FFFFFF" />
        <Ellipse cx={12} cy={13} rx={10} ry={7} fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}

function Bird({ progress, lag, lift }: { progress: Animated.Value; lag: number; lift: number }) {
  const flap = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(flap, { toValue: 1, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(flap, { toValue: 0, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        opacity: progress.interpolate({ inputRange: [0, 0.05, 0.9, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-30 - lag, 400] }) },
          { translateY: progress.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [40 + lift, 26 + lift, 34 + lift, 18 + lift] }) },
          { scaleY: flap.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) },
        ],
      }}
    >
      <Svg width={16} height={8} viewBox="0 0 16 8">
        <Path d="M1 6 Q5 1 8 5 Q11 1 15 6" stroke="rgba(255,255,255,0.85)" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

export function SkyBackdrop({ phase }: { phase: SkyPhase }) {
  const birds = useRef(new Animated.Value(0)).current;
  const meteor = useRef(new Animated.Value(0)).current;

  const stars = useMemo(
    () => (phase === 'night' ? starField(9, 7) : phase === 'midnight' ? starField(12, 13) : []),
    [phase],
  );

  const flyBirds = useCallback(() => {
    birds.setValue(0);
    Animated.timing(birds, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start();
  }, [birds]);

  const shoot = useCallback(() => {
    meteor.setValue(0);
    Animated.timing(meteor, { toValue: 1, duration: 850, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [meteor]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(FLOURISH, () => {
      if (phase === 'morning' || phase === 'day') flyBirds();
      else shoot();
    });
    // Ambient life: birds now and then in the morning, meteors at midnight
    let timer: ReturnType<typeof setInterval> | null = null;
    if (phase === 'morning') {
      flyBirds();
      timer = setInterval(flyBirds, 16000);
    } else if (phase === 'midnight') {
      shoot();
      timer = setInterval(shoot, 9000);
    }
    return () => {
      sub.remove();
      if (timer) clearInterval(timer);
    };
  }, [phase, flyBirds, shoot]);

  const cloudy = phase === 'morning' || phase === 'day';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* modern flat landscape for the phase */}
      <SkyIllustration phase={phase} />

      {/* clouds (strong by day, ghostly at night) */}
      <Cloud top={8} size={54} duration={52000} delay={0} opacity={cloudy ? 0.16 : 0.05} />
      <Cloud top={26} size={38} duration={70000} delay={9000} opacity={cloudy ? 0.11 : 0.04} />
      {cloudy && <Cloud top={16} size={26} duration={60000} delay={26000} opacity={0.09} />}

      {/* stars */}
      {stars.map((s, i) => (
        <Star key={`${phase}-${i}`} {...s} />
      ))}

      {/* flock of birds */}
      {(phase === 'morning' || phase === 'day') && (
        <>
          <Bird progress={birds} lag={0} lift={0} />
          <Bird progress={birds} lag={26} lift={14} />
          <Bird progress={birds} lag={48} lift={-8} />
        </>
      )}

      {/* shooting star */}
      {(phase === 'night' || phase === 'midnight') && (
        <Animated.View
          style={{
            position: 'absolute',
            opacity: meteor.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 0.9, 0] }),
            transform: [
              { translateX: meteor.interpolate({ inputRange: [0, 1], outputRange: [330, 60] }) },
              { translateY: meteor.interpolate({ inputRange: [0, 1], outputRange: [6, 70] }) },
              { rotate: '-200deg' },
            ],
          }}
        >
          <Svg width={46} height={3} viewBox="0 0 46 3">
            <Line x1={0} y1={1.5} x2={40} y2={1.5} stroke="rgba(255,255,255,0.0)" strokeWidth={2} />
            <Line x1={8} y1={1.5} x2={42} y2={1.5} stroke="rgba(255,255,255,0.55)" strokeWidth={1.6} strokeLinecap="round" />
            <Circle cx={43.5} cy={1.5} r={1.5} fill="#FFFFFF" />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

// ── Celestial: the tappable sun / moon in the card corner ────────────────
//
// It doubles as a live work-status badge:
//  - idle:     not checked in yet. Calm, slow breathing, faint empty ring.
//  - working:  a ring fills with progress through the shift, a live dot
//              pulses and the sun's rays turn steadily.
//  - overtime: past the shift length. The ring turns hot, an overflow arc
//              grows in red, the badge glows and shakes now and then.
//  - done:     checked out. Dimmed and resting, ring closed, a check mark.

export type WorkStatus = 'idle' | 'working' | 'overtime' | 'done';

export const WORK_STATUS_LABEL: Record<WorkStatus, string> = {
  idle: 'Not started',
  working: 'Working',
  overtime: 'Overtime',
  done: 'Off duty',
};

const RING = 58;
const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;
const GREEN = '#34D399';
const HOT = '#F87171';
const AMBER = '#FBBF24';

const AnimatedCircleC = Animated.createAnimatedComponent(Circle);

export function Celestial({
  phase,
  status = 'idle',
  progress = 0,
}: {
  phase: SkyPhase;
  status?: WorkStatus;
  /** Worked time ÷ shift length. Above 1 means overtime. */
  progress?: number;
}) {
  const rays = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const live = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const fill = useRef(new Animated.Value(0)).current;

  const ringStatus = status === 'working' || status === 'overtime' || status === 'done';

  // Ring fill follows progress (capped to one lap + one overtime lap)
  useEffect(() => {
    const target = status === 'idle' ? 0 : status === 'done' ? Math.max(1, Math.min(progress, 2)) : Math.min(progress, 2);
    Animated.timing(fill, { toValue: target, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [status, progress]);

  // Mood loops: speed and character change with the status
  useEffect(() => {
    rays.setValue(0);
    shake.setValue(0);
    const rayMs = status === 'overtime' ? 5000 : status === 'working' ? 14000 : 0;
    const glowMs = status === 'overtime' ? 650 : status === 'working' ? 1600 : 3000;
    const loops: Animated.CompositeAnimation[] = [
      Animated.loop(
        Animated.sequence([
          Animated.timing(glow, { toValue: 1, duration: glowMs, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
          Animated.timing(glow, { toValue: 0, duration: glowMs, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        ]),
      ),
    ];
    if (rayMs) {
      loops.push(Animated.loop(Animated.timing(rays, { toValue: 1, duration: rayMs, easing: Easing.linear, useNativeDriver: false })));
    }
    if (status === 'working' || status === 'overtime') {
      loops.push(
        Animated.loop(
          Animated.sequence([
            Animated.timing(live, { toValue: 1, duration: 500, useNativeDriver: false }),
            Animated.timing(live, { toValue: 0, duration: 700, useNativeDriver: false }),
          ]),
        ),
      );
    }
    if (status === 'overtime') {
      loops.push(
        Animated.loop(
          Animated.sequence([
            Animated.delay(2200),
            ...[1, -1, 0.7, -0.7, 0.3, 0].map((v) =>
              Animated.timing(shake, { toValue: v, duration: 60, useNativeDriver: false }),
            ),
          ]),
        ),
      );
    }
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [status]);

  const press = useCallback(() => {
    pulse.setValue(0);
    Animated.spring(pulse, { toValue: 1, friction: 4, tension: 160, useNativeDriver: false }).start(() => pulse.setValue(0));
    DeviceEventEmitter.emit(FLOURISH);
  }, [pulse]);

  const sunny = phase === 'morning' || phase === 'day';
  const hot = status === 'overtime';
  const resting = status === 'idle' || status === 'done';
  const sunColor = hot ? '#FB923C' : '#FDB813';

  const scale = Animated.multiply(
    pulse.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.22, 1] }),
    resting ? glow.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.03] }) : 1,
  );

  const ringColor = hot ? HOT : GREEN;

  return (
    <View style={styles.badgeColumn}>
      <Pressable
        onPress={press}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${WORK_STATUS_LABEL[status]}. ${sunny ? 'Tap to send birds across the sky.' : 'Tap for a shooting star.'}`}
      >
        <Animated.View
          style={[
            styles.ringBox,
            {
              opacity: status === 'done' ? 0.78 : 1,
              transform: [{ translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-3, 3] }) }],
            },
          ]}
        >
          {/* progress ring */}
          <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
            <Circle
              cx={RING / 2} cy={RING / 2} r={RING_R}
              stroke="rgba(255,255,255,0.16)" strokeWidth={3} fill="none"
              strokeDasharray={status === 'idle' ? '2 5' : undefined}
            />
            {ringStatus && (
              <AnimatedCircleC
                cx={RING / 2} cy={RING / 2} r={RING_R}
                stroke={status === 'done' ? 'rgba(255,255,255,0.55)' : hot ? AMBER : GREEN}
                strokeWidth={3} strokeLinecap="round" fill="none"
                strokeDasharray={`${RING_C} ${RING_C}`}
                strokeDashoffset={fill.interpolate({ inputRange: [0, 1, 2], outputRange: [RING_C, 0, 0], extrapolate: 'clamp' })}
                transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
              />
            )}
            {hot && (
              <AnimatedCircleC
                cx={RING / 2} cy={RING / 2} r={RING_R}
                stroke={HOT} strokeWidth={3.5} strokeLinecap="round" fill="none"
                strokeDasharray={`${RING_C} ${RING_C}`}
                strokeDashoffset={fill.interpolate({ inputRange: [0, 1, 2], outputRange: [RING_C, RING_C, 0], extrapolate: 'clamp' })}
                transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
              />
            )}
          </Svg>

          {/* the sun / moon itself */}
          <Animated.View style={[styles.celestialWrap, { transform: [{ scale }] }]}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                styles.glowRing,
                {
                  backgroundColor: hot ? HOT : '#FFFFFF',
                  opacity: glow.interpolate({
                    inputRange: [0, 1],
                    outputRange: hot ? [0.25, 0.55] : resting ? [0.08, 0.16] : [0.12, 0.3],
                  }),
                },
              ]}
            />
            {sunny ? (
              <Svg width={34} height={34} viewBox="0 0 34 34">
                <AnimatedSunRays rays={rays} color={sunColor} />
                <Circle cx={17} cy={17} r={7.5} fill={sunColor} />
              </Svg>
            ) : (
              <Svg width={34} height={34} viewBox="0 0 34 34">
                <Circle cx={17} cy={17} r={9} fill={hot ? '#FECACA' : '#E2E8F0'} />
                <Circle cx={21} cy={14} r={7.6} fill={phase === 'midnight' ? '#131042' : '#312E81'} />
                <Circle cx={12.5} cy={19} r={1.1} fill="rgba(148,163,184,0.5)" />
                <Circle cx={15.5} cy={23} r={0.8} fill="rgba(148,163,184,0.5)" />
              </Svg>
            )}
          </Animated.View>

          {/* live dot while on the clock */}
          {(status === 'working' || status === 'overtime') && (
            <Animated.View
              style={[
                styles.liveDot,
                {
                  backgroundColor: ringColor,
                  opacity: live.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
                  transform: [{ scale: live.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.15] }) }],
                },
              ]}
            />
          )}

          {/* checked out: done mark */}
          {status === 'done' && (
            <View style={styles.doneMark}>
              <Svg width={10} height={10} viewBox="0 0 10 10">
                <Path d="M2 5.2 L4.2 7.2 L8 3" stroke="#fff" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
          )}
        </Animated.View>
      </Pressable>

      <Text
        style={[
          styles.statusLabel,
          { color: hot ? '#FECACA' : status === 'working' ? '#A7F3D0' : 'rgba(255,255,255,0.7)' },
        ]}
        numberOfLines={1}
      >
        {WORK_STATUS_LABEL[status]}
      </Text>
    </View>
  );
}

const AnimatedGroup = Animated.createAnimatedComponent(G);

function AnimatedSunRays({ rays, color = '#FDB813' }: { rays: Animated.Value; color?: string }) {
  return (
    <AnimatedGroup transform={rays.interpolate({ inputRange: [0, 1], outputRange: ['rotate(0 17 17)', 'rotate(360 17 17)'] })}>
      {Array.from({ length: 8 }, (_, i) => {
        const rad = (i * 45 * Math.PI) / 180;
        return (
          <Line
            key={i}
            x1={17 + Math.sin(rad) * 10.5}
            y1={17 - Math.cos(rad) * 10.5}
            x2={17 + Math.sin(rad) * 14}
            y2={17 - Math.cos(rad) * 14}
            stroke={color}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        );
      })}
    </AnimatedGroup>
  );
}

const styles = StyleSheet.create({
  badgeColumn: {
    alignItems: 'center',
  },
  ringBox: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(30,27,75,0.9)',
  },
  doneMark: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(30,27,75,0.9)',
  },
  statusLabel: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  celestialWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRing: {
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
  },
});
