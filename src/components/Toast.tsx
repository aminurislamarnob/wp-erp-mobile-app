import React, { createContext, useContext, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { fontSize, spacing } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastConfig {
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
  onDismiss?: () => void;
}

type SnackbarTone = 'neutral' | 'danger' | 'warning' | 'success' | 'info';

interface SnackbarConfig {
  message: string;
  /** Optional secondary line shown beneath the message in a muted tone. */
  description?: string;
  /** Optional Feather icon shown in a leading circular badge. */
  icon?: keyof typeof Feather.glyphMap;
  /** Color tone for the icon badge and action label. */
  tone?: SnackbarTone;
  action?: { label: string; onPress: () => void };
  duration?: number; // ms; default 5000
}

interface ToastContextValue {
  show: (config: ToastConfig) => void;
  success: (title: string, message?: string, onDismiss?: () => void) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
  /** Transient bottom snackbar with optional action button (e.g. Undo). */
  snackbar: (config: SnackbarConfig) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

const ICON_MAP: Record<ToastType, keyof typeof Feather.glyphMap> = {
  success: 'check',
  error:   'x',
  warning: 'alert-triangle',
  info:    'info',
};

const TYPE_COLORS: Record<ToastType, { iconBg: string; iconColor: string }> = {
  success: { iconBg: '#D1FAE5', iconColor: '#059669' },
  error:   { iconBg: '#FEE2E2', iconColor: '#DC2626' },
  warning: { iconBg: '#FEF3C7', iconColor: '#D97706' },
  info:    { iconBg: '#DBEAFE', iconColor: '#2563EB' },
};

// Inner component — has access to theme hook
function ToastDialog({
  toast,
  scaleAnim,
  translateYAnim,
  opacityAnim,
  onDismiss,
}: {
  toast: ToastConfig;
  scaleAnim: Animated.Value;
  translateYAnim: Animated.Value;
  opacityAnim: Animated.Value;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const scheme = TYPE_COLORS[toast.type];
  const iconName = ICON_MAP[toast.type];

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <Animated.View style={[styles.overlay, { opacity: opacityAnim }]}>
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              transform: [{ scale: scaleAnim }, { translateY: translateYAnim }],
            },
          ]}
        >
          {/* Icon badge */}
          <View style={[styles.iconCircle, { backgroundColor: scheme.iconBg }]}>
            <Feather name={iconName} size={32} color={scheme.iconColor} />
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: colors.text }]}>{toast.title}</Text>

          {/* Message */}
          {toast.message ? (
            <Text style={[styles.message, { color: colors.textSecondary }]}>
              {toast.message}
            </Text>
          ) : null}

          {/* Ok button */}
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.primary }]}
            onPress={onDismiss}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>Ok</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

// Modern snackbar — dark pill with leading icon badge, message, and a pill
// action button. Slides up with a soft spring; auto-dismisses; non-modal so
// the rest of the UI stays interactive.
const SNACK_TONE_COLORS: Record<SnackbarTone, { iconBg: string; iconFg: string; action: string }> = {
  neutral: { iconBg: 'rgba(255,255,255,0.12)', iconFg: '#fff',     action: '#A5B4FC' },
  danger:  { iconBg: 'rgba(248, 113, 113, 0.18)', iconFg: '#FCA5A5', action: '#FCA5A5' },
  warning: { iconBg: 'rgba(251, 191, 36, 0.18)',  iconFg: '#FCD34D', action: '#FCD34D' },
  success: { iconBg: 'rgba(52, 211, 153, 0.18)',  iconFg: '#6EE7B7', action: '#6EE7B7' },
  info:    { iconBg: 'rgba(96, 165, 250, 0.18)',  iconFg: '#93C5FD', action: '#93C5FD' },
};

function Snackbar({
  config,
  onDismiss,
}: {
  config: SnackbarConfig;
  onDismiss: () => void;
}) {
  const slide = useRef(new Animated.Value(80)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.96)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.spring(slide, { toValue: 0, useNativeDriver: true, tension: 160, friction: 12 }),
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 180, friction: 10 }),
    ]).start();
    const t = setTimeout(onDismiss, config.duration ?? 5000);
    return () => clearTimeout(t);
  }, []);

  const tone = SNACK_TONE_COLORS[config.tone ?? 'neutral'];

  return (
    <View pointerEvents="box-none" style={styles.snackbarHost}>
      <Animated.View
        style={[
          styles.snackbar,
          {
            transform: [{ translateY: slide }, { scale }],
            opacity,
          },
        ]}
      >
        {config.icon && (
          <View style={[styles.snackbarIcon, { backgroundColor: tone.iconBg }]}>
            <Feather name={config.icon} size={18} color={tone.iconFg} />
          </View>
        )}
        <View style={styles.snackbarTextWrap}>
          <Text style={styles.snackbarMessage} numberOfLines={2}>
            {config.message}
          </Text>
          {config.description ? (
            <Text style={styles.snackbarDescription} numberOfLines={2}>
              {config.description}
            </Text>
          ) : null}
        </View>
        {config.action && (
          <TouchableOpacity
            onPress={() => {
              config.action!.onPress();
              onDismiss();
            }}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.snackbarActionBtn, { borderColor: tone.action + '55' }]}
          >
            <Text style={[styles.snackbarAction, { color: tone.action }]}>
              {config.action.label}
            </Text>
          </TouchableOpacity>
        )}
      </Animated.View>
    </View>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastConfig | null>(null);
  const [snack, setSnack] = useState<(SnackbarConfig & { id: number }) | null>(null);
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const translateYAnim = useRef(new Animated.Value(80)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const onDismissRef = useRef<(() => void) | undefined>(undefined);

  const dismiss = useCallback(() => {
    Animated.parallel([
      Animated.timing(scaleAnim, { toValue: 0.7, duration: 200, useNativeDriver: true }),
      Animated.timing(translateYAnim, { toValue: 60, duration: 200, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      setToast(null);
      onDismissRef.current?.();
      onDismissRef.current = undefined;
    });
  }, [scaleAnim, translateYAnim, opacityAnim]);

  const show = useCallback((config: ToastConfig) => {
    onDismissRef.current = config.onDismiss;
    scaleAnim.setValue(0.5);
    translateYAnim.setValue(80);
    opacityAnim.setValue(0);
    setToast(config);

    Animated.parallel([
      // Bouncy spring scale: overshoots to ~1.05 then settles at 1
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 180,
        friction: 6,
      }),
      // Slide up with bounce
      Animated.spring(translateYAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 180,
        friction: 6,
      }),
      // Quick fade in for the overlay
      Animated.timing(opacityAnim, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [scaleAnim, translateYAnim, opacityAnim]);

  const success = useCallback((title: string, message?: string, onDismiss?: () => void) => {
    show({ type: 'success', title, message, onDismiss });
  }, [show]);

  const error = useCallback((title: string, message?: string) => {
    show({ type: 'error', title, message });
  }, [show]);

  const warning = useCallback((title: string, message?: string) => {
    show({ type: 'warning', title, message });
  }, [show]);

  const info = useCallback((title: string, message?: string) => {
    show({ type: 'info', title, message });
  }, [show]);

  const snackbar = useCallback((config: SnackbarConfig) => {
    setSnack({ ...config, id: Date.now() + Math.random() });
  }, []);

  // Memoize so consumers that depend on the context value (e.g. inside
  // useCallback deps) don't get a new reference every time the provider
  // re-renders for an internal state change like showing a snackbar.
  const value = useMemo(
    () => ({ show, success, error, warning, info, snackbar }),
    [show, success, error, warning, info, snackbar]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <ToastDialog
          toast={toast}
          scaleAnim={scaleAnim}
          translateYAnim={translateYAnim}
          opacityAnim={opacityAnim}
          onDismiss={dismiss}
        />
      )}
      {snack && (
        <Snackbar
          key={snack.id}
          config={snack}
          onDismiss={() => setSnack(null)}
        />
      )}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  card: {
    width: '100%',
    borderRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSize.md + 1,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xs,
  },
  message: {
    fontSize: fontSize.sm,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  btn: {
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.xl + spacing.lg,
    borderRadius: 50,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  btnText: {
    color: '#fff',
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  snackbarHost: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg + spacing.md,
    alignItems: 'stretch',
  },
  snackbar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1F2937', // slate-800 — keeps the contrast in both themes
    borderRadius: 16,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm + 4,
    gap: spacing.sm + 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  snackbarIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  snackbarTextWrap: {
    flex: 1,
    paddingVertical: 2,
  },
  snackbarMessage: {
    color: '#F9FAFB',
    fontSize: fontSize.sm,
    fontWeight: '600',
    lineHeight: 19,
  },
  snackbarDescription: {
    color: 'rgba(249,250,251,0.7)',
    fontSize: fontSize.xs,
    marginTop: 2,
    lineHeight: 16,
  },
  snackbarActionBtn: {
    paddingVertical: 6,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  snackbarAction: {
    fontSize: fontSize.xs + 1,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
