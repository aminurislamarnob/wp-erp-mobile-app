import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { SkyPhase } from './SkyBackdrop';

/**
 * Hand-drawn landscape for the dashboard clock card, one look per phase:
 * horizon glow, two ranges of hills, an office-district skyline whose
 * windows light up after dark (a few flicker), a blinking beacon on the
 * tallest tower at night, morning mist, and a foreground tree line.
 *
 * Drawn at real pixel size (no scaling) in a band anchored to the bottom of
 * the card, so buildings keep the same size on a phone or a wide web card.
 */

const VH = 150;          // height of the scenery band in px
const GROUND = VH - 8;   // y where the skyline sits

interface Palette {
  glow: string | null;   // horizon glow colour
  glowOpacity: number;
  farHills: string;
  nearHills: string;
  skylineFar: string;
  skyline: string;
  windowLit: string;
  litRatio: number;      // share of windows lit
  glass: string | null;  // daytime glass tint on unlit windows
  trees: string;
  mist: boolean;
  beacon: boolean;
}

const PALETTES: Record<SkyPhase, Palette> = {
  morning: {
    glow: '#FDBA74', glowOpacity: 0.55,
    farHills: 'rgba(167,139,250,0.35)', nearHills: 'rgba(109,91,208,0.55)',
    skylineFar: 'rgba(76,62,170,0.55)', skyline: 'rgba(55,43,140,0.85)',
    windowLit: '#FDE68A', litRatio: 0.08, glass: 'rgba(253,230,138,0.18)',
    trees: '#2A2170', mist: true, beacon: false,
  },
  day: {
    glow: '#BAE6FD', glowOpacity: 0.3,
    farHills: 'rgba(147,197,253,0.28)', nearHills: 'rgba(79,100,201,0.5)',
    skylineFar: 'rgba(59,79,180,0.5)', skyline: 'rgba(37,50,140,0.85)',
    windowLit: '#FDE68A', litRatio: 0, glass: 'rgba(191,219,254,0.22)',
    trees: '#1E2A78', mist: false, beacon: false,
  },
  night: {
    glow: '#818CF8', glowOpacity: 0.25,
    farHills: 'rgba(67,56,202,0.35)', nearHills: 'rgba(42,38,104,0.75)',
    skylineFar: 'rgba(30,27,80,0.8)', skyline: '#17153F',
    windowLit: '#FCD34D', litRatio: 0.42, glass: null,
    trees: '#0F0D2E', mist: false, beacon: true,
  },
  midnight: {
    glow: '#312E81', glowOpacity: 0.3,
    farHills: 'rgba(30,27,75,0.5)', nearHills: 'rgba(17,15,53,0.85)',
    skylineFar: 'rgba(12,10,40,0.85)', skyline: '#08071F',
    windowLit: '#FCD34D', litRatio: 0.1, glass: null,
    trees: '#05040F', mist: false, beacon: true,
  },
};

// ── Deterministic city layout ─────────────────────────────────────────────

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

interface Building {
  x: number;
  w: number;
  h: number;
  roof: 'flat' | 'step' | 'spire';
}

function makeSkyline(seed: number, width: number, minH: number, maxH: number, minW: number, maxW: number, gap: number): Building[] {
  const r = rng(seed);
  const out: Building[] = [];
  let x = -6;
  while (x < width + 6) {
    const w = Math.round(minW + r() * (maxW - minW));
    const h = Math.round(minH + r() * (maxH - minH));
    const roll = r();
    out.push({ x, w, h, roof: roll > 0.82 ? 'spire' : roll > 0.6 ? 'step' : 'flat' });
    x += w + Math.round(r() * gap);
  }
  return out;
}

function buildingPath(b: Building): string {
  const top = GROUND - b.h;
  const x2 = b.x + b.w;
  if (b.roof === 'step') {
    const inset = Math.max(3, Math.round(b.w * 0.22));
    return `M${b.x} ${GROUND} V${top + 6} H${b.x + inset} V${top} H${x2 - inset} V${top + 6} H${x2} V${GROUND} Z`;
  }
  if (b.roof === 'spire') {
    const mid = b.x + b.w / 2;
    return `M${b.x} ${GROUND} V${top} H${mid - 2} L${mid} ${top - 12} L${mid + 2} ${top} H${x2} V${GROUND} Z`;
  }
  return `M${b.x} ${GROUND} V${top} H${x2} V${GROUND} Z`;
}

interface Win { x: number; y: number; lit: boolean; flicker: boolean }

function makeWindows(buildings: Building[], litRatio: number, seed: number): Win[] {
  const r = rng(seed);
  const wins: Win[] = [];
  let flickers = 0;
  for (const b of buildings) {
    if (b.w < 16) continue;
    const cols = Math.floor((b.w - 6) / 6);
    const rows = Math.floor((b.h - 14) / 8);
    const startX = b.x + (b.w - cols * 6) / 2 + 1;
    for (let c = 0; c < cols; c++) {
      for (let row = 0; row < rows; row++) {
        const lit = r() < litRatio;
        const flicker = lit && flickers < 7 && r() < 0.12;
        if (flicker) flickers++;
        wins.push({ x: startX + c * 6, y: GROUND - b.h + 10 + row * 8, lit, flicker });
      }
    }
  }
  return wins;
}

function tallest(buildings: Building[], width: number) {
  return buildings.reduce((a, b) => (b.h > a.h && b.x > width * 0.1 && b.x < width * 0.75 ? b : a), buildings[0]);
}

// ── Animated bits ─────────────────────────────────────────────────────────

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedG = Animated.createAnimatedComponent(G);

function FlickerWindow({ x, y, color, delay }: { x: number; y: number; color: string; delay: number }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 0.15, duration: 500, useNativeDriver: false }),
        Animated.delay(1800 + delay),
        Animated.timing(v, { toValue: 1, duration: 400, useNativeDriver: false }),
        Animated.delay(2600),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return <AnimatedRect x={x} y={y} width={3} height={4} rx={0.5} fill={color} opacity={v} />;
}

function Beacon({ x, y }: { x: number; y: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 180, useNativeDriver: false }),
        Animated.timing(v, { toValue: 0, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.delay(900),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <>
      <AnimatedCircle cx={x} cy={y} r={5} fill="#F87171" opacity={v.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] })} />
      <AnimatedCircle cx={x} cy={y} r={1.6} fill="#EF4444" opacity={v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] })} />
    </>
  );
}

function Mist({ width }: { width: number }) {
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(drift, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <AnimatedG transform={drift.interpolate({ inputRange: [0, 1], outputRange: ['translate(-14 0)', 'translate(14 0)'] })}>
      <Rect x={-30} y={GROUND - 34} width={width + 60} height={26} fill="url(#mist)" />
      <Rect x={-30} y={GROUND - 12} width={width + 60} height={18} fill="url(#mist)" opacity={0.8} />
    </AnimatedG>
  );
}

// ── Scene ─────────────────────────────────────────────────────────────────

export function SkyScenery({ phase }: { phase: SkyPhase }) {
  const [width, setWidth] = useState(0);
  return (
    <View
      style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      pointerEvents="none"
    >
      {width > 0 && <Scene phase={phase} width={width} />}
    </View>
  );
}

function Scene({ phase, width }: { phase: SkyPhase; width: number }) {
  const p = PALETTES[phase];
  const W = width;
  const near = useMemo(() => makeSkyline(11, W, 34, 82, 20, 38, 3), [W]);
  const far = useMemo(() => makeSkyline(23, W, 24, 56, 14, 30, 2), [W]);
  const tower = useMemo(() => tallest(near, W), [near, W]);
  const windows = useMemo(() => makeWindows(near, p.litRatio, phase === 'midnight' ? 41 : 37), [near, phase]);
  const farWindows = useMemo(
    () => (p.litRatio > 0 ? makeWindows(far, p.litRatio * 0.6, 53).filter((w) => w.lit) : []),
    [far, phase],
  );
  const x = (f: number) => Math.round(W * f); // fraction of width → px

  return (
    <Svg width={W} height={VH} viewBox={`0 0 ${W} ${VH}`}>
      <Defs>
        <RadialGradient id="glow" cx="22%" cy="100%" rx="60%" ry="90%">
          <Stop offset="0" stopColor={p.glow ?? '#000'} stopOpacity={p.glowOpacity} />
          <Stop offset="1" stopColor={p.glow ?? '#000'} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#FCE7F3" stopOpacity={0.22} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.trees} stopOpacity={0.9} />
          <Stop offset="1" stopColor={p.trees} stopOpacity={1} />
        </LinearGradient>
        {/* fade the whole band in from the top so it blends into the sky */}
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="0.35" stopColor="#FFFFFF" stopOpacity={1} />
        </LinearGradient>
      </Defs>

      {/* horizon glow */}
      {p.glow && <Rect x={0} y={0} width={W} height={VH} fill="url(#glow)" />}

      <G opacity={0.82}>
        {/* far and near hills */}
        <Path
          d={`M0 ${GROUND - 34} C${x(0.15)} ${GROUND - 60} ${x(0.3)} ${GROUND - 50} ${x(0.42)} ${GROUND - 40} S${x(0.68)} ${GROUND - 68} ${x(0.82)} ${GROUND - 50} S${x(0.97)} ${GROUND - 44} ${W} ${GROUND - 48} V${VH} H0 Z`}
          fill={p.farHills}
        />
        <Path
          d={`M0 ${GROUND - 14} C${x(0.12)} ${GROUND - 32} ${x(0.28)} ${GROUND - 24} ${x(0.4)} ${GROUND - 18} S${x(0.62)} ${GROUND - 36} ${x(0.78)} ${GROUND - 22} S${x(0.95)} ${GROUND - 24} ${W} ${GROUND - 28} V${VH} H0 Z`}
          fill={p.nearHills}
        />

        {/* distant skyline */}
        <G fill={p.skylineFar}>
          {far.map((b, i) => (
            <Path key={i} d={buildingPath({ ...b, h: Math.round(b.h * 0.85) })} />
          ))}
        </G>
        {farWindows.map((w, i) => (
          <Rect key={`fw${i}`} x={w.x} y={w.y + 8} width={2} height={3} fill={p.windowLit} opacity={0.45} />
        ))}

        {/* main skyline */}
        <G fill={p.skyline}>
          {near.map((b, i) => (
            <Path key={i} d={buildingPath(b)} />
          ))}
        </G>

        {/* windows: glass by day, lit after dark */}
        {windows.map((w, i) => {
          if (w.flicker) return <FlickerWindow key={i} x={w.x} y={w.y} color={p.windowLit} delay={(i * 377) % 2400} />;
          if (w.lit) return <Rect key={i} x={w.x} y={w.y} width={3} height={4} rx={0.5} fill={p.windowLit} opacity={0.9} />;
          if (p.glass) return <Rect key={i} x={w.x} y={w.y} width={3} height={4} rx={0.5} fill={p.glass} />;
          return null;
        })}

        {/* blinking aircraft beacon on the tallest tower */}
        {p.beacon && <Beacon x={tower.x + tower.w / 2} y={GROUND - tower.h - (tower.roof === 'spire' ? 12 : 2)} />}

        {/* morning mist rolling between the buildings */}
        {p.mist && <Mist width={W} />}

        {/* foreground tree line and ground */}
        <Path d={treeLine(W)} fill="url(#ground)" />
      </G>
    </Svg>
  );
}

/** A ground strip with clumps of rounded trees spaced along the width. */
function treeLine(W: number): string {
  const r = rng(77);
  let d = `M0 ${GROUND + 4}`;
  let x = 0;
  while (x < W) {
    const gap = 30 + Math.round(r() * 70);
    x += gap;
    const clump = 1 + Math.floor(r() * 3);
    for (let i = 0; i < clump && x < W; i++) {
      const h = 10 + Math.round(r() * 10);
      d += ` L${x} ${GROUND + 4} Q${x + 7} ${GROUND - h} ${x + 14} ${GROUND + 4}`;
      x += 12;
    }
  }
  d += ` L${W} ${GROUND + 4} V${VH} H0 Z`;
  return d;
}
