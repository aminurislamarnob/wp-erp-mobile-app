import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { fontSize, spacing } from '../constants/theme';

/**
 * Playful full-screen reactions for check-in, check-out and leave requests.
 *
 *   const celebrate = useCelebration();
 *   celebrate(checkInReaction({ shiftStart: '09:00:00' }));
 */

export interface Reaction {
  emoji: string;          // the big illustration
  particles: string[];    // emoji that burst out around it
  title: string;
  message: string;
  accent: string;         // ring + title colour
  motion: 'bounce' | 'wobble' | 'float' | 'spin';
}

type Celebrate = (reaction: Reaction, onDone?: () => void) => void;

const CelebrationContext = createContext<Celebrate | null>(null);

export function useCelebration(): Celebrate {
  const ctx = useContext(CelebrationContext);
  if (!ctx) throw new Error('useCelebration must be used within CelebrationProvider');
  return ctx;
}

// ── Picking a reaction ────────────────────────────────────────────────────

const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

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

/** "HH:MM:SS" elapsed string → seconds. */
export function hmsToSeconds(hms?: string | null): number {
  if (!hms) return 0;
  const [h = 0, m = 0, s = 0] = hms.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 3600 + m * 60 + s;
}

export function checkInReaction(opts: { shiftStart?: string | null; now?: Date } = {}): Reaction {
  const now = opts.now ?? new Date();
  const day = now.getDay();
  const start = toMinutes(opts.shiftStart) ?? 9 * 60;
  const diff = nowMinutes(now) - start; // + = late, - = early

  if (day === 0 || day === 6) {
    return {
      emoji: '🦸', particles: ['⚡', '💪', '✨', '🔥'], accent: '#8B5CF6', motion: 'spin',
      title: 'Weekend warrior!',
      message: pick(['Working on a weekend? Legend behaviour.', 'The office plants missed you. Probably.']),
    };
  }
  if (diff <= -30) {
    return {
      emoji: '🐦', particles: ['🪱', '☀️', '✨', '🌤️'], accent: '#F59E0B', motion: 'float',
      title: 'Early bird!',
      message: pick(['You beat the coffee machine today.', 'Caught the worm. And the best parking spot.', 'Even the sun is impressed.']),
    };
  }
  if (diff <= 10) {
    return {
      emoji: '🚀', particles: ['⭐', '✨', '🎯', '💫'], accent: '#10B981', motion: 'bounce',
      title: 'Right on time!',
      message: pick(['Punctuality level: Swiss watch.', 'Clocked in like a pro. Let\'s go!', 'Perfect landing. Have a great day!']),
    };
  }
  if (diff <= 60) {
    return {
      emoji: '🐢', particles: ['💨', '⏰', '🍃', '✨'], accent: '#F97316', motion: 'wobble',
      title: 'Fashionably late',
      message: pick(['Slow and steady... still counts!', 'Traffic? Alarm? We won\'t ask. 😉', 'Better late than never!']),
    };
  }
  return {
    emoji: '🦥', particles: ['😴', '⏰', '💤', '☕'], accent: '#EF4444', motion: 'wobble',
    title: 'Look who\'s here!',
    message: pick(['The legend has finally arrived.', 'Snooze button: 1, You: 0.', 'Good afternoon, sunshine! ☀️']),
  };
}

export function checkOutReaction(opts: { workedSeconds?: number; shiftEnd?: string | null; now?: Date } = {}): Reaction {
  const now = opts.now ?? new Date();
  const hours = (opts.workedSeconds ?? 0) / 3600;
  const end = toMinutes(opts.shiftEnd) ?? 18 * 60;
  const minutesNow = nowMinutes(now);

  if (now.getHours() >= 21 || now.getHours() < 4) {
    return {
      emoji: '🦉', particles: ['🌙', '⭐', '✨', '🌌'], accent: '#6366F1', motion: 'float',
      title: 'Night owl, go home!',
      message: pick(['The moon says hi. Your bed says hurry.', 'Code can wait. Sleep can\'t. 🌙']),
    };
  }
  if (hours >= 9) {
    return {
      emoji: '🏆', particles: ['🎉', '🔥', '💪', '⭐'], accent: '#F59E0B', motion: 'spin',
      title: 'Overtime hero!',
      message: pick([`${hours.toFixed(1)} hours! Someone get this person a cape.`, 'You out-worked the office lights today.']),
    };
  }
  if (hours > 0 && hours < 4) {
    return {
      emoji: '🥷', particles: ['💨', '👀', '🤫', '✨'], accent: '#0EA5E9', motion: 'wobble',
      title: 'Ninja exit!',
      message: pick(['Short day? Your secret is safe with us. 🤫', 'In, out, gone. Smooth.']),
    };
  }
  if (minutesNow < end - 30) {
    return {
      emoji: '🏃', particles: ['💨', '🎒', '🚌', '✨'], accent: '#14B8A6', motion: 'bounce',
      title: 'Off you go!',
      message: pick(['Early escape unlocked. Enjoy the evening!', 'Beat the traffic like a champ.']),
    };
  }
  return {
    emoji: '🎉', particles: ['🍕', '🛋️', '🎮', '✨'], accent: '#10B981', motion: 'bounce',
    title: 'Day well done!',
    message: pick(['Laptop closed. Couch mode: ON. 🛋️', 'Another day conquered. Go have fun!', 'Great work today. See you tomorrow! 👋']),
  };
}

export function leaveReaction(opts: { policyName?: string; days?: number } = {}): Reaction {
  const name = (opts.policyName || '').toLowerCase();
  const days = opts.days ?? 1;

  if (/sick|medical|ill/.test(name)) {
    return {
      emoji: '🤒', particles: ['🍵', '💊', '🛌', '❤️‍🩹'], accent: '#EC4899', motion: 'float',
      title: 'Get well soon!',
      message: pick(['Rest up, drink tea, binge something good. 🍵', 'Your only task now: get better. ❤️']),
    };
  }
  if (/matern|patern|parent/.test(name)) {
    return {
      emoji: '👶', particles: ['🍼', '💕', '🧸', '✨'], accent: '#F472B6', motion: 'float',
      title: 'Request sent!',
      message: 'Wishing you and the little one all the best. 💕',
    };
  }
  if (days >= 3) {
    return {
      emoji: '🏖️', particles: ['🌴', '☀️', '🍹', '✈️'], accent: '#06B6D4', motion: 'float',
      title: 'Vacation mode loading…',
      message: pick([`${days} days of freedom requested. Pack the sunscreen! 🧴`, 'Out-of-office reply: "Gone fishing." 🎣']),
    };
  }
  return {
    emoji: '😎', particles: ['🌤️', '🎈', '✨', '🍦'], accent: '#8B5CF6', motion: 'bounce',
    title: 'Leave requested!',
    message: pick(['A little break never hurt anyone. Fingers crossed! 🤞', 'Request is flying to your manager. ✈️', 'Me-time incoming. Enjoy it! 🍦']),
  };
}

// ── Overlay ───────────────────────────────────────────────────────────────

const PARTICLE_COUNT = 12;
const AUTO_DISMISS_MS = 3200;
const useNativeDriver = Platform.OS !== 'web';

function CelebrationOverlay({ reaction, onClose }: { reaction: Reaction; onClose: () => void }) {
  const { colors } = useTheme();
  const backdrop = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const loop = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;

  const particles = useMemo(
    () => Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.4;
      const distance = 110 + Math.random() * 70;
      return {
        emoji: reaction.particles[i % reaction.particles.length],
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        rotate: `${Math.round(Math.random() * 360 - 180)}deg`,
        size: 18 + Math.random() * 14,
      };
    }),
    [reaction],
  );

  useEffect(() => {
    Animated.parallel([
      Animated.timing(backdrop, { toValue: 1, duration: 200, useNativeDriver }),
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver }),
      Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver }),
    ]).start();

    const motion = Animated.loop(
      Animated.sequence([
        Animated.timing(loop, { toValue: 1, duration: reaction.motion === 'spin' ? 1200 : 600, easing: Easing.inOut(Easing.quad), useNativeDriver }),
        Animated.timing(loop, { toValue: 0, duration: reaction.motion === 'spin' ? 0 : 600, easing: Easing.inOut(Easing.quad), useNativeDriver }),
      ]),
    );
    motion.start();

    const timer = setTimeout(onClose, AUTO_DISMISS_MS);
    return () => {
      clearTimeout(timer);
      motion.stop();
    };
  }, [reaction]);

  const emojiTransform = (() => {
    switch (reaction.motion) {
      case 'bounce':
        return [{ translateY: loop.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) }];
      case 'wobble':
        return [{ rotate: loop.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '12deg'] }) }];
      case 'float':
        return [
          { translateY: loop.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) },
          { rotate: loop.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] }) },
        ];
      case 'spin':
        return [{ rotateY: loop.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }];
    }
  })();

  return (
    <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Dismiss" />
      <Animated.View
        style={[
          styles.card,
          { backgroundColor: colors.surface, transform: [{ scale: pop }] },
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.stage}>
          {particles.map((p, i) => (
            <Animated.Text
              key={i}
              style={[
                styles.particle,
                {
                  fontSize: p.size,
                  opacity: burst.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, p.x] }) },
                    { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, p.y] }) },
                    { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.rotate] }) },
                    { scale: burst.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1.2, 0.8] }) },
                  ],
                },
              ]}
            >
              {p.emoji}
            </Animated.Text>
          ))}
          <View style={[styles.ring, { borderColor: reaction.accent, backgroundColor: reaction.accent + '22' }]}>
            <Animated.Text style={[styles.emoji, { transform: emojiTransform }]}>{reaction.emoji}</Animated.Text>
          </View>
        </View>
        <Text style={[styles.title, { color: reaction.accent }]}>{reaction.title}</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>{reaction.message}</Text>
        <Pressable onPress={onClose} style={[styles.button, { backgroundColor: reaction.accent }]}>
          <Text style={styles.buttonText}>Nice!</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    overflow: 'visible',
  },
  stage: {
    width: 160,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  ring: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 68,
  },
  particle: {
    position: 'absolute',
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  message: {
    fontSize: fontSize.md,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.lg,
  },
  button: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xl,
    borderRadius: 999,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: fontSize.md,
  },
});
