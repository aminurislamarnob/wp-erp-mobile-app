import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { fontSize, spacing } from '../constants/theme';

/**
 * Polished confirmation overlay for check-in, check-out and leave requests.
 *
 *   const celebrate = useCelebration();
 *   celebrate(checkInReaction({ shiftStart: '09:00:00' }));
 */

export interface Reaction {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  message: string;
  accent: string;            // icon + title colour
  detail?: string;           // small line under the message, e.g. the time
}

type Celebrate = (reaction: Reaction, onDone?: () => void) => void;

const CelebrationContext = createContext<Celebrate | null>(null);

export function useCelebration(): Celebrate {
  const ctx = useContext(CelebrationContext);
  if (!ctx) throw new Error('useCelebration must be used within CelebrationProvider');
  return ctx;
}

// ── Picking a reaction ────────────────────────────────────────────────────

/** "HH:MM[:SS]" → minutes since midnight, or null. */
function toMinutes(time?: string | null): number | null {
  if (!time) return null;
  const [h, m] = time.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function nowMinutes(now: Date) {
  return now.getHours() * 60 + now.getMinutes();
}

function formatClock(now: Date): string {
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

/** "HH:MM:SS" elapsed string → seconds. */
export function hmsToSeconds(hms?: string | null): number {
  if (!hms) return 0;
  const [h = 0, m = 0, s = 0] = hms.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 3600 + m * 60 + s;
}

function formatHours(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

const GREEN = '#10B981';
const AMBER = '#F59E0B';
const BLUE = '#3B82F6';
const INDIGO = '#6366F1';
const TEAL = '#14B8A6';

export function checkInReaction(opts: { shiftStart?: string | null; now?: Date } = {}): Reaction {
  const now = opts.now ?? new Date();
  const day = now.getDay();
  const start = toMinutes(opts.shiftStart) ?? 9 * 60;
  const diff = nowMinutes(now) - start; // + = late, - = early
  const detail = `Checked in at ${formatClock(now)}`;

  if (day === 0 || day === 6) {
    return {
      icon: 'briefcase', accent: INDIGO, detail,
      title: 'Checked in',
      message: 'Weekend session recorded. Appreciate the extra commitment.',
    };
  }
  if (diff <= -30) {
    return {
      icon: 'sunrise', accent: AMBER, detail,
      title: 'Checked in early',
      message: `You're ${Math.abs(diff)} minutes ahead of schedule. Have a productive day.`,
    };
  }
  if (diff <= 10) {
    return {
      icon: 'check-circle', accent: GREEN, detail,
      title: 'Checked in',
      message: 'Right on schedule. Have a productive day.',
    };
  }
  return {
    icon: 'clock', accent: AMBER, detail,
    title: 'Checked in',
    message: `Noted ${diff} minutes after your shift start. Your workday starts now.`,
  };
}

export function checkOutReaction(opts: { workedSeconds?: number; shiftEnd?: string | null; now?: Date } = {}): Reaction {
  const now = opts.now ?? new Date();
  const worked = opts.workedSeconds ?? 0;
  const hours = worked / 3600;
  const end = toMinutes(opts.shiftEnd) ?? 18 * 60;
  const minutesNow = nowMinutes(now);
  const detail = worked > 0
    ? `${formatHours(worked)} logged · Checked out at ${formatClock(now)}`
    : `Checked out at ${formatClock(now)}`;

  if (now.getHours() >= 21 || now.getHours() < 4) {
    return {
      icon: 'moon', accent: INDIGO, detail,
      title: 'Checked out',
      message: 'A late finish — make sure to get some rest.',
    };
  }
  if (hours >= 9) {
    return {
      icon: 'award', accent: AMBER, detail,
      title: 'Checked out',
      message: 'A long day with extra hours on record. Well done.',
    };
  }
  if (minutesNow < end - 30) {
    return {
      icon: 'log-out', accent: TEAL, detail,
      title: 'Checked out',
      message: 'Leaving ahead of schedule — your hours are recorded.',
    };
  }
  return {
    icon: 'check-circle', accent: GREEN, detail,
    title: 'Checked out',
    message: 'Your workday is complete. See you tomorrow.',
  };
}

export function leaveReaction(opts: { policyName?: string; days?: number } = {}): Reaction {
  const name = (opts.policyName || '').toLowerCase();
  const days = opts.days ?? 1;
  const span = days === 1 ? '1 day' : `${days} days`;
  const detail = opts.policyName ? `${opts.policyName} · ${span}` : span;

  if (/sick|medical|ill/.test(name)) {
    return {
      icon: 'heart', accent: '#EC4899', detail,
      title: 'Request submitted',
      message: 'Your sick leave request is on its way to your manager. Get well soon.',
    };
  }
  if (/matern|patern|parent/.test(name)) {
    return {
      icon: 'heart', accent: '#EC4899', detail,
      title: 'Request submitted',
      message: 'Your leave request has been sent for approval. Best wishes to you and your family.',
    };
  }
  if (days >= 3) {
    return {
      icon: 'send', accent: BLUE, detail,
      title: 'Request submitted',
      message: `Your ${span} leave request has been sent for approval. You'll be notified once it's reviewed.`,
    };
  }
  return {
    icon: 'send', accent: BLUE, detail,
    title: 'Request submitted',
    message: "Your leave request has been sent for approval. You'll be notified once it's reviewed.",
  };
}

// ── Overlay ───────────────────────────────────────────────────────────────

const AUTO_DISMISS_MS = 2800;
const useNativeDriver = Platform.OS !== 'web';

function CelebrationOverlay({ reaction, onClose }: { reaction: Reaction; onClose: () => void }) {
  const { colors } = useTheme();
  const backdrop = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;
  const icon = useRef(new Animated.Value(0)).current;
  const halo = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(backdrop, { toValue: 1, duration: 180, useNativeDriver }),
        Animated.timing(card, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver }),
      ]),
      Animated.parallel([
        Animated.spring(icon, { toValue: 1, friction: 6, tension: 120, useNativeDriver }),
        Animated.timing(halo, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver }),
      ]),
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
            transform: [
              { translateY: card.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
              { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
            ],
          },
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.stage}>
          <Animated.View
            style={[
              styles.halo,
              {
                borderColor: reaction.accent,
                opacity: halo.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.35, 0] }),
                transform: [{ scale: halo.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.45] }) }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.iconCircle,
              {
                backgroundColor: reaction.accent + '1A',
                transform: [{ scale: icon.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
                opacity: icon,
              },
            ]}
          >
            <Feather name={reaction.icon} size={34} color={reaction.accent} />
          </Animated.View>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{reaction.title}</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>{reaction.message}</Text>
        {reaction.detail ? (
          <View style={[styles.detailChip, { backgroundColor: reaction.accent + '14' }]}>
            <Text style={[styles.detailText, { color: reaction.accent }]}>{reaction.detail}</Text>
          </View>
        ) : null}
        <Pressable
          onPress={onClose}
          style={({ pressed }) => [styles.button, { backgroundColor: reaction.accent, opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.buttonText}>Done</Text>
        </Pressable>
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
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  stage: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  halo: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  message: {
    fontSize: fontSize.sm,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  detailChip: {
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  detailText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  button: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xl,
    borderRadius: 10,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: fontSize.md,
  },
});
