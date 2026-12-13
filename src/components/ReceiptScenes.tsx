import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';

/**
 * Interactive animated SVG scenes for the confirmation receipts.
 * Each scene animates from live data (punch time, leave type) and
 * replays with a flourish when tapped.
 */

export type SceneSpec =
  | { type: 'clock'; hour: number; minute: number; night: boolean }
  | { type: 'plane' }
  | { type: 'heart' };

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

const W = 220;
const H = 104;

// ── Clock: hands sweep to the recorded time; tap to replay ───────────────

const CX = 110;
const CY = 56;
const R = 30;

function ClockScene({ hour, minute, night }: { hour: number; minute: number; night: boolean }) {
  const sweep = useRef(new Animated.Value(0)).current;
  const rays = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const twinkle = useRef(new Animated.Value(0)).current;

  const hourAngle = (hour % 12) * 30 + minute * 0.5;
  const minuteAngle = minute * 6;

  const play = useCallback(() => {
    sweep.setValue(0);
    Animated.spring(sweep, { toValue: 1, friction: 9, tension: 26, useNativeDriver: false }).start();
  }, [sweep]);

  useEffect(() => {
    play();
    const loops = [
      Animated.loop(Animated.timing(rays, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: false })),
      Animated.loop(
        Animated.sequence([
          Animated.timing(bob, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
          Animated.timing(bob, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        ]),
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(twinkle, { toValue: 1, duration: 900, useNativeDriver: false }),
          Animated.timing(twinkle, { toValue: 0, duration: 900, useNativeDriver: false }),
        ]),
      ),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, []);

  const ticks = [0, 90, 180, 270].map((a) => {
    const rad = (a * Math.PI) / 180;
    return {
      x1: CX + Math.sin(rad) * (R - 5),
      y1: CY - Math.cos(rad) * (R - 5),
      x2: CX + Math.sin(rad) * (R - 2),
      y2: CY - Math.cos(rad) * (R - 2),
      key: a,
    };
  });

  return (
    <Pressable onPress={play} accessibilityRole="image" accessibilityLabel="Clock showing the recorded time. Tap to replay.">
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {/* slow-turning rays behind the dial */}
        <AnimatedG
          transform={rays.interpolate({ inputRange: [0, 1], outputRange: [`rotate(0 ${CX} ${CY})`, `rotate(360 ${CX} ${CY})`] })}
        >
          {Array.from({ length: 8 }, (_, i) => {
            const rad = (i * 45 * Math.PI) / 180;
            return (
              <Line
                key={i}
                x1={CX + Math.sin(rad) * (R + 8)}
                y1={CY - Math.cos(rad) * (R + 8)}
                x2={CX + Math.sin(rad) * (R + 13)}
                y2={CY - Math.cos(rad) * (R + 13)}
                stroke="rgba(255,255,255,0.18)"
                strokeWidth={2}
                strokeLinecap="round"
              />
            );
          })}
        </AnimatedG>

        {/* sun or moon, gently floating */}
        {night ? (
          <AnimatedG transform={bob.interpolate({ inputRange: [0, 1], outputRange: ['translate(0 0)', 'translate(0 -4)'] })}>
            <Circle cx={176} cy={24} r={9} fill="rgba(226,232,240,0.9)" />
            <Circle cx={180} cy={21} r={7.5} fill="#312E81" />
          </AnimatedG>
        ) : (
          <AnimatedCircle
            cx={40}
            cy={bob.interpolate({ inputRange: [0, 1], outputRange: [26, 22] })}
            r={10}
            fill="rgba(251,191,36,0.9)"
          />
        )}

        {/* twinkling stars at night */}
        {night && (
          <>
            <AnimatedCircle cx={34} cy={20} r={1.6} fill="#fff" opacity={twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] })} />
            <AnimatedCircle cx={54} cy={38} r={1.3} fill="#fff" opacity={twinkle.interpolate({ inputRange: [0, 1], outputRange: [1, 0.2] })} />
            <AnimatedCircle cx={152} cy={46} r={1.3} fill="#fff" opacity={twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0.15] })} />
          </>
        )}

        {/* dial */}
        <Circle cx={CX} cy={CY} r={R} stroke="rgba(255,255,255,0.9)" strokeWidth={2.5} fill="rgba(255,255,255,0.06)" />
        {ticks.map((t) => (
          <Line key={t.key} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="rgba(255,255,255,0.7)" strokeWidth={2} strokeLinecap="round" />
        ))}

        {/* hands sweep from 12:00 to the recorded time */}
        <AnimatedLine
          x1={CX}
          y1={CY}
          x2={CX}
          y2={CY - (R - 14)}
          stroke="#fff"
          strokeWidth={3}
          strokeLinecap="round"
          transform={sweep.interpolate({ inputRange: [0, 1], outputRange: [`rotate(0 ${CX} ${CY})`, `rotate(${hourAngle} ${CX} ${CY})`] })}
        />
        <AnimatedLine
          x1={CX}
          y1={CY}
          x2={CX}
          y2={CY - (R - 7)}
          stroke="#fff"
          strokeWidth={2}
          strokeLinecap="round"
          transform={sweep.interpolate({
            inputRange: [0, 1],
            outputRange: [`rotate(0 ${CX} ${CY})`, `rotate(${minuteAngle + 360} ${CX} ${CY})`],
          })}
        />
        <Circle cx={CX} cy={CY} r={2.6} fill="#fff" />
      </Svg>
    </Pressable>
  );
}

// ── Paper plane: flies the request across; tap for a barrel roll ─────────

const TRAIL = 'M24,82 C70,76 92,36 188,30';
const TRAIL_LEN = 190;

function PlaneScene() {
  const flight = useRef(new Animated.Value(0)).current;
  const roll = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;

  const fly = useCallback(() => {
    flight.setValue(0);
    Animated.timing(flight, { toValue: 1, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [flight]);

  const barrelRoll = useCallback(() => {
    roll.setValue(0);
    Animated.timing(roll, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start();
  }, [roll]);

  useEffect(() => {
    fly();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(drift, { toValue: 0, duration: 2400, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <Pressable onPress={barrelRoll} accessibilityRole="image" accessibilityLabel="Paper plane carrying your request. Tap for a flourish.">
      <View style={{ width: W, height: H }}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
          {/* drifting clouds */}
          <AnimatedEllipse
            cx={drift.interpolate({ inputRange: [0, 1], outputRange: [52, 62] })}
            cy={30} rx={16} ry={6} fill="rgba(255,255,255,0.16)"
          />
          <AnimatedEllipse
            cx={drift.interpolate({ inputRange: [0, 1], outputRange: [150, 138] })}
            cy={70} rx={20} ry={7} fill="rgba(255,255,255,0.12)"
          />
          {/* dotted trail revealed behind the plane */}
          <AnimatedPath
            d={TRAIL}
            stroke="rgba(255,255,255,0.55)"
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
            strokeDasharray="1 7"
            strokeDashoffset={flight.interpolate({ inputRange: [0, 1], outputRange: [TRAIL_LEN, 0] })}
          />
        </Svg>
        {/* the plane rides above on its own transform so the tap roll composes cleanly */}
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: [
              { translateX: flight.interpolate({ inputRange: [0, 0.5, 1], outputRange: [12, 86, 172] }) },
              { translateY: flight.interpolate({ inputRange: [0, 0.5, 1], outputRange: [70, 40, 16] }) },
              { rotate: flight.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['14deg', '-10deg', '-2deg'] }) },
            ],
          }}
        >
          <Animated.View style={{ transform: [{ rotate: roll.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
            <Svg width={30} height={24} viewBox="0 0 30 24">
              <Path d="M1 12 L29 2 L19 22 L14 14 Z" fill="#FFFFFF" />
              <Path d="M14 14 L29 2 L17 17 Z" fill="rgba(199,210,254,0.9)" />
            </Svg>
          </Animated.View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

// ── Heart: steady pulse; tap for a double beat ────────────────────────────

const HEART_D =
  'M110 70 C96 58 84 48 84 36 C84 27 91 21 99 21 C104 21 108 24 110 28 ' +
  'C112 24 116 21 121 21 C129 21 136 27 136 36 C136 48 124 58 110 70 Z';

function HeartScene() {
  const beat = useRef(new Animated.Value(0)).current;
  const halo = useRef(new Animated.Value(0)).current;

  const pulseOnce = useCallback((peak: number, up: number, down: number) =>
    Animated.sequence([
      Animated.timing(beat, { toValue: peak, duration: up, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.timing(beat, { toValue: 0, duration: down, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
    ]), [beat]);

  const doubleBeat = useCallback(() => {
    halo.setValue(0);
    Animated.parallel([
      Animated.sequence([pulseOnce(1, 140, 120), pulseOnce(1, 140, 260)]),
      Animated.timing(halo, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]).start();
  }, [halo, pulseOnce]);

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([pulseOnce(0.55, 220, 420), Animated.delay(900)]));
    loop.start();
    return () => loop.stop();
  }, []);

  const scale = beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });

  return (
    <Pressable onPress={doubleBeat} accessibilityRole="image" accessibilityLabel="Beating heart. Tap for an extra beat.">
      <View style={{ width: W, height: H, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
          <AnimatedCircle
            cx={110} cy={46} r={34}
            stroke="rgba(255,255,255,0.6)" strokeWidth={1.5} fill="none"
            opacity={halo.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.6, 0] })}
            transform={halo.interpolate({ inputRange: [0, 1], outputRange: ['scale(0.8 0.8) translate(27.5 11.5)', 'scale(1.3 1.3) translate(-25.4 -10.6)'] })}
          />
          {/* little ECG line under the heart */}
          <Path
            d="M70 86 L95 86 L101 78 L108 92 L114 82 L118 86 L150 86"
            stroke="rgba(255,255,255,0.45)" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round"
          />
        </Svg>
        <Animated.View style={{ transform: [{ scale }], marginTop: -12 }}>
          <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <Path d={HEART_D} fill="rgba(255,255,255,0.92)" />
          </Svg>
        </Animated.View>
      </View>
    </Pressable>
  );
}

// ── Dispatcher ────────────────────────────────────────────────────────────

export function ReceiptScene({ spec, onInteract }: { spec: SceneSpec; onInteract?: () => void }) {
  const scene = (() => {
    switch (spec.type) {
      case 'clock':
        return <ClockScene hour={spec.hour} minute={spec.minute} night={spec.night} />;
      case 'plane':
        return <PlaneScene />;
      case 'heart':
        return <HeartScene />;
    }
  })();
  // Let the parent know the person is playing with the scene (to hold the card open)
  return <View onTouchStart={onInteract}>{scene}</View>;
}

// ── PunchLoader: in-flight state for the clock buttons ───────────────────
// A mini clock whose hand sweeps while the punch is being recorded,
// with a label and rippling dots, breathing gently.

export function PunchLoader({ label, color = '#FFFFFF' }: { label: string; color?: string }) {
  const spin = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const dots = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;

  useEffect(() => {
    const loops = [
      Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.cubic), useNativeDriver: false })),
      Animated.loop(
        Animated.sequence([
          Animated.timing(breathe, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
          Animated.timing(breathe, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        ]),
      ),
      Animated.loop(
        Animated.stagger(160, dots.map((d) =>
          Animated.sequence([
            Animated.timing(d, { toValue: 1, duration: 260, useNativeDriver: false }),
            Animated.timing(d, { toValue: 0, duration: 260, useNativeDriver: false }),
            Animated.delay(240),
          ]),
        )),
      ),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, []);

  return (
    <Animated.View
      style={[
        punchStyles.row,
        { transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] },
      ]}
    >
      <Svg width={18} height={18} viewBox="0 0 18 18">
        <Circle cx={9} cy={9} r={7.4} stroke={color} strokeWidth={1.6} fill="none" opacity={0.85} />
        <AnimatedLine
          x1={9} y1={9} x2={9} y2={3.6}
          stroke={color} strokeWidth={1.8} strokeLinecap="round"
          transform={spin.interpolate({ inputRange: [0, 1], outputRange: ['rotate(0 9 9)', 'rotate(360 9 9)'] })}
        />
        <Circle cx={9} cy={9} r={1} fill={color} />
      </Svg>
      <Text style={[punchStyles.label, { color }]}>{label}</Text>
      <View style={punchStyles.dots}>
        {dots.map((d, i) => (
          <Animated.Text
            key={i}
            style={[
              punchStyles.dot,
              {
                color,
                opacity: d.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }),
                transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }],
              },
            ]}
          >
            .
          </Animated.Text>
        ))}
      </View>
    </Animated.View>
  );
}

const punchStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  dots: {
    flexDirection: 'row',
    marginLeft: -4,
  },
  dot: {
    fontSize: 16,
    fontWeight: '800',
  },
});
