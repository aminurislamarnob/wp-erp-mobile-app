import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../contexts/ThemeContext';
import { fontSize, spacing } from '../constants/theme';

/**
 * Confirmation receipts for check-in, check-out and leave requests,
 * styled after the dashboard clock card (indigo gradient, info rows).
 *
 *   const celebrate = useCelebration();
 *   celebrate(checkInReaction({ shiftStart: '09:00:00' }));
 */

interface ReceiptRow {
  label: string;
  value: string;
  highlight?: boolean; // tint the value with the accent colour
}

export interface Reaction {
  label: string;       // small uppercase header, e.g. "CHECKED IN"
  headline: string;    // large line in the gradient header (time or date range)
  subhead: string;     // line under the headline (date / policy)
  rows: ReceiptRow[];
  note: string;        // one quiet human sentence under the rows
  accent: string;      // status + tick colour
}

type Celebrate = (reaction: Reaction, onDone?: () => void) => void;

const CelebrationContext = createContext<Celebrate | null>(null);

export function useCelebration(): Celebrate {
  const ctx = useContext(CelebrationContext);
  if (!ctx) throw new Error('useCelebration must be used within CelebrationProvider');
  return ctx;
}

// ── Time helpers ──────────────────────────────────────────────────────────

/** "HH:MM[:SS]" → minutes since midnight. Treats missing/zero as unknown. */
function toMinutes(time?: string | null): number | null {
  if (!time) return null;
  const [h, m] = time.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const total = h * 60 + m;
  return total === 0 ? null : total; // '00:00:00' means "no shift set"
}

function minutesTo12h(total: number): string {
  let h = Math.floor(total / 60);
  const m = String(total % 60).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

function formatClock(now: Date): string {
  return minutesTo12h(now.getHours() * 60 + now.getMinutes());
}

function formatDay(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** "HH:MM:SS" elapsed string → seconds. */
export function hmsToSeconds(hms?: string | null): number {
  if (!hms) return 0;
  const [h = 0, m = 0, s = 0] = hms.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 3600 + m * 60 + s;
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

const GREEN = '#34D399';
const AMBER = '#FBBF24';
const SKY = '#7DD3FC';

// ── Building receipts ─────────────────────────────────────────────────────

export function checkInReaction(opts: { shiftStart?: string | null; now?: Date } = {}): Reaction {
  const now = opts.now ?? new Date();
  const day = now.getDay();
  const start = toMinutes(opts.shiftStart);
  const diff = start === null ? null : now.getHours() * 60 + now.getMinutes() - start;

  const rows: ReceiptRow[] = [];
  let note = 'Have a productive day.';
  let status: ReceiptRow = { label: 'Status', value: 'Recorded', highlight: true };
  let accent = GREEN;

  if (day === 0 || day === 6) {
    status = { label: 'Status', value: 'Weekend session', highlight: true };
    accent = SKY;
    note = 'Logged outside the regular work week.';
  } else if (diff !== null && diff < -5) {
    status = { label: 'Status', value: `${Math.abs(diff)} min early`, highlight: true };
    note = 'Ahead of schedule — have a productive day.';
  } else if (diff !== null && diff <= 10) {
    status = { label: 'Status', value: 'On time', highlight: true };
  } else if (diff !== null) {
    status = { label: 'Status', value: `${formatDuration(diff)} late`, highlight: true };
    accent = AMBER;
    note = 'Noted after shift start — your workday begins now.';
  }

  rows.push(status);
  if (start !== null) rows.push({ label: 'Shift starts', value: minutesTo12h(start) });

  return {
    label: 'CHECKED IN',
    headline: formatClock(now),
    subhead: formatDay(now),
    rows,
    note,
    accent,
  };
}

export function checkOutReaction(opts: { workedSeconds?: number; shiftEnd?: string | null; now?: Date } = {}): Reaction {
  const now = opts.now ?? new Date();
  const worked = opts.workedSeconds ?? 0;
  const workedMin = Math.round(worked / 60);
  const end = toMinutes(opts.shiftEnd);
  const minutesNow = now.getHours() * 60 + now.getMinutes();

  const rows: ReceiptRow[] = [];
  let note = 'Your workday is complete. See you tomorrow.';
  let status: ReceiptRow = { label: 'Status', value: 'Completed', highlight: true };
  let accent = GREEN;

  if (worked >= 9 * 3600) {
    status = { label: 'Status', value: 'Overtime', highlight: true };
    accent = AMBER;
    note = 'Extra hours on record today — well done.';
  } else if (end !== null && minutesNow < end - 30) {
    status = { label: 'Status', value: 'Left early', highlight: true };
    accent = SKY;
    note = 'Checked out ahead of schedule — hours are recorded.';
  }
  if (now.getHours() >= 21 || now.getHours() < 4) {
    note = 'A late finish — make sure to get some rest.';
  }

  rows.push(status);
  if (workedMin > 0) rows.push({ label: 'Hours logged', value: formatDuration(workedMin) });
  if (end !== null) rows.push({ label: 'Shift ends', value: minutesTo12h(end) });

  return {
    label: 'CHECKED OUT',
    headline: formatClock(now),
    subhead: formatDay(now),
    rows,
    note,
    accent,
  };
}

export function leaveReaction(
  opts: { policyName?: string; days?: number; startDate?: Date; endDate?: Date } = {}
): Reaction {
  const name = (opts.policyName || '').toLowerCase();
  const days = opts.days ?? 1;
  const span = days === 1 ? '1 day' : `${days} days`;

  const headline =
    opts.startDate && opts.endDate
      ? days === 1
        ? formatShortDate(opts.startDate)
        : `${formatShortDate(opts.startDate)}  →  ${formatShortDate(opts.endDate)}`
      : span;

  let note = "You'll be notified once it's reviewed.";
  if (/sick|medical|ill/.test(name)) note = 'Sent to your manager — get well soon.';
  else if (/matern|patern|parent/.test(name)) note = 'Best wishes to you and your family.';

  const rows: ReceiptRow[] = [{ label: 'Status', value: 'Pending approval', highlight: true }];
  if (opts.policyName) rows.push({ label: 'Leave type', value: opts.policyName });
  rows.push({ label: 'Duration', value: span });

  return {
    label: 'LEAVE REQUEST',
    headline,
    subhead: 'Submitted for approval',
    rows,
    note,
    accent: SKY,
  };
}

// ── Animated tick (SVG stroke draw) ──────────────────────────────────────

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const RING_R = 22;
const RING_C = 2 * Math.PI * RING_R;
const TICK_LEN = 30;

function DrawnTick() {
  const ring = useRef(new Animated.Value(0)).current;
  const tick = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(ring, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(tick, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: false }),
    ]).start();
  }, []);

  return (
    <Svg width={56} height={56} viewBox="0 0 56 56">
      <Circle cx={28} cy={28} r={RING_R} stroke="rgba(255,255,255,0.25)" strokeWidth={2.5} fill="none" />
      <AnimatedCircle
        cx={28}
        cy={28}
        r={RING_R}
        stroke="#FFFFFF"
        strokeWidth={2.5}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${RING_C}`}
        strokeDashoffset={ring.interpolate({ inputRange: [0, 1], outputRange: [RING_C, 0] })}
        transform="rotate(-90 28 28)"
      />
      <AnimatedPath
        d="M19 28.5 L25.5 35 L37.5 22"
        stroke="#FFFFFF"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={`${TICK_LEN}`}
        strokeDashoffset={tick.interpolate({ inputRange: [0, 1], outputRange: [TICK_LEN, 0] })}
      />
    </Svg>
  );
}

// ── Overlay ───────────────────────────────────────────────────────────────

const AUTO_DISMISS_MS = 3400;

function CelebrationOverlay({ reaction, onClose }: { reaction: Reaction; onClose: () => void }) {
  const { colors } = useTheme();
  const backdrop = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(backdrop, { toValue: 1, duration: 180, useNativeDriver: false }),
      Animated.timing(card, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]).start();
    const timer = setTimeout(onClose, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [reaction]);

  return (
    <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Dismiss" />
      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            opacity: card,
            transform: [{ translateY: card.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }],
          },
        ]}
        pointerEvents="box-none"
      >
        {/* Gradient header — same palette as the dashboard clock card */}
        <LinearGradient colors={['#1E1B4B', '#312E81', '#3730A3']} style={styles.header}>
          <DrawnTick />
          <Text style={styles.headerLabel}>{reaction.label}</Text>
          <Text style={styles.headline}>{reaction.headline}</Text>
          <Text style={styles.subhead}>{reaction.subhead}</Text>
        </LinearGradient>

        {/* Receipt rows */}
        <View style={styles.body}>
          {reaction.rows.map((row, i) => (
            <View
              key={row.label}
              style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
            >
              <Text style={[styles.rowLabel, { color: colors.textSecondary }]}>{row.label}</Text>
              <Text
                style={[
                  styles.rowValue,
                  { color: row.highlight ? reaction.accent : colors.text },
                ]}
              >
                {row.value}
              </Text>
            </View>
          ))}
          <Text style={[styles.note, { color: colors.textSecondary }]}>{reaction.note}</Text>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.button, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
          >
            <Text style={styles.buttonText}>Done</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

export function CelebrationProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<{ reaction: Reaction; onDone?: () => void; key: number } | null>(null);

  const celebrate = useCallback<Celebrate>((reaction, onDone) => {
    setCurrent({ reaction, onDone, key: Date.now() });
  }, []);

  const close = useCallback(() => {
    setCurrent((prev) => {
      prev?.onDone?.();
      return null;
    });
  }, []);

  return (
    <CelebrationContext.Provider value={celebrate}>
      {children}
      <Modal visible={!!current} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
        {current && <CelebrationOverlay key={current.key} reaction={current.reaction} onClose={close} />}
      </Modal>
    </CelebrationContext.Provider>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    overflow: 'hidden',
  },
  header: {
    alignItems: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  headerLabel: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: fontSize.xs,
    fontWeight: '700',
    letterSpacing: 2.5,
    marginTop: spacing.sm,
  },
  headline: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  subhead: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: fontSize.sm,
    marginTop: 2,
  },
  body: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
  },
  rowLabel: {
    fontSize: fontSize.sm,
  },
  rowValue: {
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  note: {
    fontSize: fontSize.xs,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  button: {
    paddingVertical: spacing.sm + 2,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: fontSize.md,
  },
});
