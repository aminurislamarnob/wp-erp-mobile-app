import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { fontSize, spacing } from '../constants/theme';

export interface SheetAction {
  label: string;
  onPress?: () => void;
  destructive?: boolean;
  /** Optional icon to render alongside the label. */
  icon?: keyof typeof Feather.glyphMap;
}

export interface ActionSheetConfig {
  title?: string;
  message?: string;
  /** Optional icon shown above the title (uses primary color tint). */
  icon?: keyof typeof Feather.glyphMap;
  /** Tint for the icon badge — defaults to theme primary. Use 'danger' for destructive flows. */
  tone?: 'primary' | 'danger' | 'warning' | 'success';
  actions: SheetAction[];
  /** Whether to show a Cancel option at the bottom (default true). */
  cancelable?: boolean;
  cancelLabel?: string;
  /**
   * Presentation style:
   *  - 'centered' (default): floating rounded card vertically centered.
   *  - 'sheet': drawer that slides up from the bottom edge with a handle bar.
   */
  presentation?: 'centered' | 'sheet';
}

interface ActionSheetContextValue {
  show: (config: ActionSheetConfig) => void;
  /**
   * Convenience for destructive confirms — single destructive action + Cancel.
   * `confirmLabel` defaults to "Confirm".
   */
  confirm: (config: {
    title: string;
    message?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    onConfirm: () => void;
    tone?: ActionSheetConfig['tone'];
    icon?: keyof typeof Feather.glyphMap;
  }) => void;
}

const ActionSheetContext = createContext<ActionSheetContextValue | null>(null);

export function useActionSheet(): ActionSheetContextValue {
  const ctx = useContext(ActionSheetContext);
  if (!ctx) throw new Error('useActionSheet must be used within ActionSheetProvider');
  return ctx;
}

const TONE_COLORS = {
  primary: { bg: '#E0E7FF', fg: '#4338CA' },
  danger: { bg: '#FEE2E2', fg: '#DC2626' },
  warning: { bg: '#FEF3C7', fg: '#D97706' },
  success: { bg: '#D1FAE5', fg: '#059669' },
} as const;

function Sheet({
  config,
  onDismiss,
}: {
  config: ActionSheetConfig;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const isSheet = config.presentation === 'sheet';

  // Centered presentation animation values.
  const scale = useRef(new Animated.Value(0.9)).current;
  const centerTranslate = useRef(new Animated.Value(40)).current;
  // Bottom-sheet animation value (initial off-screen).
  const sheetTranslate = useRef(new Animated.Value(600)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (isSheet) {
      Animated.parallel([
        Animated.spring(sheetTranslate, {
          toValue: 0,
          useNativeDriver: true,
          tension: 140,
          friction: 14,
        }),
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 180, friction: 8 }),
        Animated.spring(centerTranslate, { toValue: 0, useNativeDriver: true, tension: 180, friction: 8 }),
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, []);

  function close(after?: () => void) {
    if (isSheet) {
      Animated.parallel([
        Animated.timing(sheetTranslate, { toValue: 600, duration: 200, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(() => {
        onDismiss();
        after?.();
      });
    } else {
      Animated.parallel([
        Animated.timing(scale, { toValue: 0.95, duration: 150, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }),
      ]).start(() => {
        onDismiss();
        after?.();
      });
    }
  }

  const tone = TONE_COLORS[config.tone ?? 'primary'];
  const cancelable = config.cancelable !== false;
  const cancelLabel = config.cancelLabel ?? 'Cancel';

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={() => close()}
      statusBarTranslucent
    >
      <Animated.View style={[isSheet ? styles.sheetOverlay : styles.overlay, { opacity }]}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => cancelable && close()}
        />

        {isSheet ? (
          <Animated.View
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surface,
                transform: [{ translateY: sheetTranslate }],
              },
            ]}
          >
            <View style={styles.sheetHandle}>
              <View style={[styles.sheetHandleBar, { backgroundColor: colors.border }]} />
            </View>

            {(config.title || config.icon) && (
              <View style={styles.sheetHeader}>
                {config.icon && (
                  <View style={[styles.sheetIconBadge, { backgroundColor: tone.bg }]}>
                    <Feather name={config.icon} size={20} color={tone.fg} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  {config.title ? (
                    <Text style={[styles.sheetTitle, { color: colors.text }]}>
                      {config.title}
                    </Text>
                  ) : null}
                  {config.message ? (
                    <Text style={[styles.sheetMessage, { color: colors.textSecondary }]}>
                      {config.message}
                    </Text>
                  ) : null}
                </View>
              </View>
            )}

            <ScrollView
              style={{ maxHeight: 460 }}
              contentContainerStyle={styles.sheetActions}
              showsVerticalScrollIndicator={false}
            >
              {config.actions.map((a, i) => {
                const fg = a.destructive ? colors.error : colors.text;
                const accent = a.destructive ? colors.error : colors.primary;
                return (
                  <TouchableOpacity
                    key={i}
                    style={[styles.sheetRow, { borderBottomColor: colors.border }]}
                    activeOpacity={0.7}
                    onPress={() => close(() => a.onPress?.())}
                  >
                    {a.icon && (
                      <View style={[styles.sheetRowIcon, { backgroundColor: accent + '18' }]}>
                        <Feather name={a.icon} size={18} color={accent} />
                      </View>
                    )}
                    <Text style={[styles.sheetRowText, { color: fg }]}>{a.label}</Text>
                    <Feather name="chevron-right" size={16} color={colors.textLight} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {cancelable && (
              <TouchableOpacity
                style={[styles.sheetCancel, { backgroundColor: colors.background }]}
                activeOpacity={0.75}
                onPress={() => close()}
              >
                <Text style={[styles.sheetCancelText, { color: colors.text }]}>
                  {cancelLabel}
                </Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        ) : (
          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                transform: [{ scale }, { translateY: centerTranslate }],
              },
            ]}
          >
            {config.icon && (
              <View style={[styles.iconCircle, { backgroundColor: tone.bg }]}>
                <Feather name={config.icon} size={28} color={tone.fg} />
              </View>
            )}

            {config.title ? (
              <Text style={[styles.title, { color: colors.text }]}>{config.title}</Text>
            ) : null}

            {config.message ? (
              <Text style={[styles.message, { color: colors.textSecondary }]}>
                {config.message}
              </Text>
            ) : null}

            <ScrollView
              style={styles.actionsScroll}
              contentContainerStyle={styles.actions}
              showsVerticalScrollIndicator={false}
            >
              {config.actions.map((a, i) => {
                const fg = a.destructive ? colors.error : colors.primary;
                return (
                  <TouchableOpacity
                    key={i}
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor: a.destructive
                          ? (colors.error + '14')
                          : (colors.primary + '14'),
                      },
                    ]}
                    activeOpacity={0.75}
                    onPress={() => close(() => a.onPress?.())}
                  >
                    {a.icon && (
                      <Feather name={a.icon} size={16} color={fg} style={{ marginRight: 8 }} />
                    )}
                    <Text style={[styles.actionText, { color: fg }]}>{a.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {cancelable && (
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                activeOpacity={0.75}
                onPress={() => close()}
              >
                <Text style={[styles.cancelText, { color: colors.textSecondary }]}>
                  {cancelLabel}
                </Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        )}
      </Animated.View>
    </Modal>
  );
}

export function ActionSheetProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<(ActionSheetConfig & { id: number }) | null>(null);

  const show = useCallback((cfg: ActionSheetConfig) => {
    setConfig({ ...cfg, id: Date.now() + Math.random() });
  }, []);

  const confirm = useCallback(
    (c: {
      title: string;
      message?: string;
      confirmLabel?: string;
      cancelLabel?: string;
      onConfirm: () => void;
      tone?: ActionSheetConfig['tone'];
      icon?: keyof typeof Feather.glyphMap;
      presentation?: ActionSheetConfig['presentation'];
    }) => {
      show({
        title: c.title,
        message: c.message,
        icon: c.icon ?? (c.tone === 'danger' ? 'alert-triangle' : 'help-circle'),
        tone: c.tone ?? 'danger',
        presentation: c.presentation ?? 'sheet',
        actions: [
          {
            label: c.confirmLabel ?? 'Confirm',
            destructive: c.tone === 'danger' || c.tone === undefined,
            icon: c.tone === 'danger' ? 'trash-2' : undefined,
            onPress: c.onConfirm,
          },
        ],
        cancelLabel: c.cancelLabel,
      });
    },
    [show]
  );

  const value = useMemo(() => ({ show, confirm }), [show, confirm]);

  return (
    <ActionSheetContext.Provider value={value}>
      {children}
      {config && <Sheet key={config.id} config={config} onDismiss={() => setConfig(null)} />}
    </ActionSheetContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    alignItems: 'stretch',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: spacing.md,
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
    marginBottom: spacing.sm,
  },
  actionsScroll: {
    maxHeight: 320,
    marginTop: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
  },
  actionText: {
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  cancelBtn: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cancelText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
  },

  // ── Bottom-sheet presentation ──
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 18,
  },
  sheetHandle: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  sheetHandleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  sheetIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: fontSize.md + 1,
    fontWeight: '700',
  },
  sheetMessage: {
    fontSize: fontSize.sm,
    marginTop: 2,
    lineHeight: 19,
  },
  sheetActions: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  sheetRowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetRowText: {
    flex: 1,
    fontSize: fontSize.md,
    fontWeight: '500',
  },
  sheetCancel: {
    marginTop: spacing.sm,
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 14,
    alignItems: 'center',
  },
  sheetCancelText: {
    fontSize: fontSize.md,
    fontWeight: '700',
  },
});
