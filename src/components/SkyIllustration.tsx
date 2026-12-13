import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { svgAnimated } from './svgAnimated';
import type { SkyPhase } from './SkyBackdrop';

/**
 * Modern flat landscape behind the dashboard clock card.
 *
 * Layered mountain ranges with soft vertical gradients, drifting mist,
 * rolling hills and rounded tree clusters in the foreground, all drawn in
 * translucent tints of the card's own indigo so the card stays blue and
 * the white text stays readable. Each phase adds its own detail:
 *  - morning: a sun rising behind the far range, warm horizon glow, mist
 *  - day: brighter, cooler ranges with a light haze
 *  - night: a winding river and twinkling town lights in the valley
 *  - midnight: a faint Milky Way band, dense star dust, a few lights
 *
 * Drawn in a 400×300 viewBox, scaled to cover the card and anchored to
 * the bottom so the horizon stays in view on phone and wide web cards.
 */

const VW = 400;
const VH = 300;

/** Overall strength of the landscape: kept low so it stays a subtle backdrop. */
const ILLUSTRATION_OPACITY = 0.4;

interface Palette {
  glow: string;
  glowOpacity: number;
  far: [string, string];
  mid: [string, string];
  near: [string, string];
  front: string;
  layerOpacity: [number, number, number, number]; // far, mid, near, front
  mist: number; // mist strength 0..1
  river: boolean;
  lights: number; // number of town lights
  milkyWay: boolean;
  sun: boolean;
}

const PALETTES: Record<SkyPhase, Palette> = {
  morning: {
    glow: '#F9A8D4', glowOpacity: 0.45,
    far: ['#C4B5FD', '#8B5CF6'], mid: ['#8B5CF6', '#5B21B6'], near: ['#6D28D9', '#3B0764'],
    front: '#2E1065', layerOpacity: [0.35, 0.45, 0.55, 0.75],
    mist: 1, river: false, lights: 0, milkyWay: false, sun: true,
  },
  day: {
    glow: '#BAE6FD', glowOpacity: 0.3,
    far: ['#BFDBFE', '#818CF8'], mid: ['#93C5FD', '#4F46E5'], near: ['#6366F1', '#312E81'],
    front: '#1E1B4B', layerOpacity: [0.3, 0.4, 0.5, 0.7],
    mist: 0.5, river: false, lights: 0, milkyWay: false, sun: false,
  },
  night: {
    glow: '#818CF8', glowOpacity: 0.28,
    far: ['#6366F1', '#312E81'], mid: ['#4338CA', '#1E1B4B'], near: ['#312E81', '#0F0D2E'],
    front: '#0B0A24', layerOpacity: [0.4, 0.55, 0.7, 0.85],
    mist: 0.35, river: true, lights: 16, milkyWay: false, sun: false,
  },
  midnight: {
    glow: '#4338CA', glowOpacity: 0.22,
    far: ['#3730A3', '#1E1B4B'], mid: ['#312E81', '#0F0D2E'], near: ['#1E1B4B', '#05040F'],
    front: '#03020A', layerOpacity: [0.4, 0.55, 0.75, 0.9],
    mist: 0.2, river: false, lights: 6, milkyWay: true, sun: false,
  },
};

// ── geometry helpers ──────────────────────────────────────────────────────

/** Smooth ridge through the given points, closed down to the bottom. */
function ridge(points: [number, number][]): string {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    d += ` Q${x0} ${y0} ${mx} ${my}`;
    if (i === points.length - 1) d += ` T${x1} ${y1}`;
  }
  return `${d} V${VH} H0 Z`;
}

const FAR = ridge([[-10, 176], [34, 140], [72, 164], [122, 104], [176, 160], [214, 132], [262, 168], [318, 96], [366, 150], [410, 124]]);
const MID = ridge([[-10, 200], [44, 166], [96, 192], [152, 146], [212, 196], [262, 170], [304, 192], [354, 154], [410, 190]]);
const NEAR = ridge([[-10, 230], [60, 214], [130, 226], [200, 212], [270, 228], [340, 210], [410, 224]]);
const FRONT = ridge([[-10, 262], [80, 252], [170, 262], [250, 254], [330, 264], [410, 256]]);

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

// Pines standing on the near hills
const PINES: [number, number, number][] = [
  [52, 216, 13], [62, 218, 9], [148, 222, 11], [160, 224, 8], [232, 218, 12],
  [244, 221, 9], [318, 214, 12], [329, 217, 8],
];

// Rounded tree clusters framing the foreground corners
const CANOPIES: [number, number, number][] = [
  [-6, 252, 30], [26, 262, 22], [50, 276, 18], [8, 284, 26],
  [406, 248, 32], [374, 262, 22], [352, 278, 17], [396, 286, 26],
];

// ── animated bits ─────────────────────────────────────────────────────────

const AnimatedG = svgAnimated(G);
const AnimatedCircle = svgAnimated(Circle);

function useLoop(duration: number, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return v;
}

function MistBand({ y, h, strength, duration, shift }: { y: number; h: number; strength: number; duration: number; shift: number }) {
  const v = useLoop(duration);
  return (
    <AnimatedG
      opacity={strength}
      transform={v.interpolate({ inputRange: [0, 1], outputRange: [`translate(${-shift} 0)`, `translate(${shift} 0)`] })}
    >
      <Rect x={-40} y={y} width={VW + 80} height={h} fill="url(#mist)" />
    </AnimatedG>
  );
}

function TownLight({ x, y, r, delay }: { x: number; y: number; r: number; delay: number }) {
  const v = useLoop(1400 + (delay % 900), delay);
  return (
    <AnimatedCircle
      cx={x}
      cy={y}
      r={r}
      fill="#FCD34D"
      opacity={v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] })}
    />
  );
}

function RisingSun() {
  const v = useLoop(3200);
  return (
    <G>
      <AnimatedCircle cx={236} cy={172} r={38} fill="#FDE68A"
        opacity={v.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.1] })} />
      <AnimatedCircle cx={236} cy={172} r={26} fill="#FDE68A"
        opacity={v.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.18] })} />
      <Circle cx={236} cy={172} r={16} fill="url(#sun)" />
    </G>
  );
}

// ── scene ─────────────────────────────────────────────────────────────────

export function SkyIllustration({ phase }: { phase: SkyPhase }) {
  const p = PALETTES[phase];
  const [oFar, oMid, oNear, oFront] = p.layerOpacity;

  const lights = useMemo(() => {
    const r = rng(phase === 'night' ? 19 : 31);
    return Array.from({ length: p.lights }, (_, i) => ({
      x: 150 + r() * 120,
      y: 216 + r() * 16,
      r: 0.8 + r() * 0.8,
      delay: Math.round(r() * 2400) + i * 37,
    }));
  }, [phase]);

  const dust = useMemo(() => {
    if (!p.milkyWay) return [];
    const r = rng(5);
    return Array.from({ length: 70 }, () => ({ x: r() * VW, y: r() * 150, r: 0.3 + r() * 0.6, o: 0.25 + r() * 0.5 }));
  }, [phase]);

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${VW} ${VH}`}
      preserveAspectRatio="xMidYMax slice"
      style={[StyleSheet.absoluteFill, { opacity: ILLUSTRATION_OPACITY }]}
      pointerEvents="none"
    >
      <Defs>
        <RadialGradient id="glow" cx="59%" cy="58%" rx="60%" ry="40%">
          <Stop offset="0" stopColor={p.glow} stopOpacity={p.glowOpacity} />
          <Stop offset="1" stopColor={p.glow} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="sun" cx="50%" cy="45%" r="55%">
          <Stop offset="0" stopColor="#FFFBEB" />
          <Stop offset="1" stopColor="#FCD34D" />
        </RadialGradient>
        <RadialGradient id="milky" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#C7D2FE" stopOpacity={0.22} />
          <Stop offset="1" stopColor="#C7D2FE" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="far" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.far[0]} />
          <Stop offset="1" stopColor={p.far[1]} />
        </LinearGradient>
        <LinearGradient id="mid" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.mid[0]} />
          <Stop offset="1" stopColor={p.mid[1]} />
        </LinearGradient>
        <LinearGradient id="near" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.near[0]} />
          <Stop offset="1" stopColor={p.near[1]} />
        </LinearGradient>
        <LinearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#EEF2FF" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#EEF2FF" stopOpacity={0.35} />
          <Stop offset="1" stopColor="#EEF2FF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="river" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#C7D2FE" stopOpacity={0.15} />
          <Stop offset="1" stopColor="#C7D2FE" stopOpacity={0.45} />
        </LinearGradient>
      </Defs>

      {/* horizon glow */}
      <Rect x={0} y={0} width={VW} height={VH} fill="url(#glow)" />

      {/* midnight: Milky Way band and star dust */}
      {p.milkyWay && (
        <>
          <Ellipse cx={250} cy={60} rx={190} ry={26} fill="url(#milky)" transform="rotate(-24 250 60)" />
          {dust.map((s, i) => (
            <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#E0E7FF" opacity={s.o} />
          ))}
        </>
      )}

      {/* morning: sun rising behind the far range */}
      {p.sun && <RisingSun />}

      {/* far range */}
      <Path d={FAR} fill="url(#far)" opacity={oFar} />
      <MistBand y={168} h={30} strength={p.mist} duration={9000} shift={12} />

      {/* middle range */}
      <Path d={MID} fill="url(#mid)" opacity={oMid} />
      <MistBand y={194} h={26} strength={p.mist * 0.8} duration={11000} shift={16} />

      {/* valley: river and town lights after dark */}
      {p.river && (
        <Path
          d="M168 300 C178 272 236 262 214 244 C198 232 240 226 262 214"
          stroke="url(#river)"
          strokeWidth={3}
          strokeLinecap="round"
          fill="none"
        />
      )}
      {lights.map((l, i) => (
        <TownLight key={i} {...l} />
      ))}

      {/* near hills with pines */}
      <G opacity={oNear}>
        <Path d={NEAR} fill="url(#near)" />
        {PINES.map(([x, y, h], i) => (
          <Path key={i} d={`M${x} ${y - h} L${x + h * 0.38} ${y} L${x - h * 0.38} ${y} Z`} fill={p.near[1]} />
        ))}
      </G>

      {/* foreground ground and rounded tree clusters */}
      <G opacity={oFront}>
        <Path d={FRONT} fill={p.front} />
        {CANOPIES.map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r} fill={p.front} />
        ))}
      </G>
    </Svg>
  );
}
