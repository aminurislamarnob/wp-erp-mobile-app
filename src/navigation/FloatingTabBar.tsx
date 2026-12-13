import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { cardShadow, radius, spacing, fontSize } from '../constants/theme';
import { checkStandupPermission } from '../api/endpoints';

/**
 * Floating purple tab bar with a raised yellow "+" in the middle.
 *
 * Shows four destinations around the "+": Home and Leave on the left,
 * Attendance (or Profile when attendance is off) and More on the right.
 * Profile stays a registered tab so the avatar and quick links can still
 * open it. The "+" opens a sheet of quick actions.
 */

const ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  Dashboard: 'home',
  Leave: 'calendar',
  Attendance: 'clock',
  Profile: 'user',
  More: 'grid',
};

const LABELS: Record<string, string> = {
  Dashboard: 'Home',
  Leave: 'Leave',
  Attendance: 'Attendance',
  Profile: 'Profile',
  More: 'More',
};

interface QuickAction {
  key: string;
  icon: keyof typeof Feather.glyphMap;
  label: string;
  hint: string;
  tint: string;
  go: () => void;
}

export default function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const { isModuleActive } = useAuth();
  const insets = useSafeAreaInsets();
  const [sheetOpen, setSheetOpen] = useState(false);
  // Recording a standup needs erp_manage_standup, same as the Standup screen's button.
  const [canRecordStandup, setCanRecordStandup] = useState(false);
  useEffect(() => {
    checkStandupPermission().then(setCanRecordStandup).catch(() => setCanRecordStandup(false));
  }, []);

  const routeNames = state.routes.map((r) => r.name);
  const right = routeNames.includes('Attendance') ? 'Attendance' : 'Profile';
  const slots = ['Dashboard', 'Leave', '+', right, 'More'];

  const focusedName = state.routes[state.index]?.name;

  const goTo = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (focusedName !== name && !event.defaultPrevented) navigation.navigate(name);
  };

  const actions: QuickAction[] = [
    {
      key: 'leave', icon: 'send', label: 'Apply for leave', hint: 'Request time off',
      tint: colors.primary,
      go: () => navigation.navigate('Leave', { screen: 'NewLeaveRequest' }),
    },
    ...(canRecordStandup
      ? [{
          key: 'standup', icon: 'mic' as const, label: 'Record standup', hint: 'Log today’s standup',
          tint: colors.success,
          go: () => navigation.navigate('More', { screen: 'MoreStandupForm' }),
        }]
      : []),
    ...(isModuleActive('reimbursement')
      ? [{
          key: 'payment', icon: 'credit-card' as const, label: 'Payment request', hint: 'Submit a reimbursement',
          tint: colors.warning,
          go: () => navigation.navigate('More', { screen: 'MorePaymentRequestNew' }),
        }]
      : []),
    ...(routeNames.includes('Attendance')
      ? [{
          key: 'attendance', icon: 'clock' as const, label: 'Check in / out', hint: 'Open the attendance clock',
          tint: colors.info,
          go: () => navigation.navigate('Attendance'),
        }]
      : []),
  ];

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, spacing.sm) + 4, backgroundColor: colors.background }]}>
      <View style={[styles.bar, { backgroundColor: colors.primary }, cardShadow(colors, 'raised')]}>
        {slots.map((name) =>
          name === '+' ? (
            <View key="plus" style={styles.plusSlot}>
              <PlusButton
                ringColor={colors.background}
                color={colors.accent}
                open={sheetOpen}
                onPress={() => setSheetOpen(true)}
              />
            </View>
          ) : (
            <TabButton
              key={name}
              icon={ICONS[name]}
              label={LABELS[name]}
              active={focusedName === name}
              onPress={() => goTo(name)}
            />
          ),
        )}
      </View>

      <QuickActionsSheet
        open={sheetOpen}
        actions={actions}
        onClose={() => setSheetOpen(false)}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

function TabButton({ icon, label, active, onPress }: { icon: keyof typeof Feather.glyphMap; label: string; active: boolean; onPress: () => void }) {
  const v = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: active ? 1 : 0, friction: 7, tension: 140, useNativeDriver: false }).start();
  }, [active]);
  return (
    <TouchableOpacity
      style={styles.tab}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <Animated.View
        style={[
          styles.tabPill,
          {
            backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.18)'] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
          },
        ]}
      >
        <Feather name={icon} size={21} color={active ? '#FFFFFF' : 'rgba(255,255,255,0.62)'} />
      </Animated.View>
      <Animated.View style={[styles.tabDot, { opacity: v }]} />
    </TouchableOpacity>
  );
}

function PlusButton({ ringColor, color, open, onPress }: { ringColor: string; color: string; open: boolean; onPress: () => void }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(spin, { toValue: open ? 1 : 0, friction: 6, tension: 120, useNativeDriver: false }).start();
  }, [open]);
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel="Quick actions"
      style={[styles.plus, { backgroundColor: color, borderColor: ringColor }]}
    >
      <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) }] }}>
        <Feather name="plus" size={28} color="#FFFFFF" />
      </Animated.View>
    </TouchableOpacity>
  );
}

function QuickActionsSheet({
  open,
  actions,
  onClose,
  bottomInset,
}: {
  open: boolean;
  actions: QuickAction[];
  onClose: () => void;
  bottomInset: number;
}) {
  const { colors } = useTheme();
  const v = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    if (open) {
      setVisible(true);
      Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    } else {
      Animated.timing(v, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: false })
        .start(() => setVisible(false));
    }
  }, [open]);

  const pick = (a: QuickAction) => {
    onClose();
    setTimeout(a.go, 120);
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(18,16,31,0.45)', opacity: v }]} />
      </Pressable>
      <Animated.View
        style={[
          styles.sheet,
          { backgroundColor: colors.surface, paddingBottom: Math.max(bottomInset, spacing.md) + spacing.md },
          {
            opacity: v,
            transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }],
          },
        ]}
      >
        <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
        <Text style={[styles.sheetTitle, { color: colors.text }]}>Quick actions</Text>
        <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>What would you like to do?</Text>
        {actions.map((a, idx) => (
          <TouchableOpacity key={a.key} style={[styles.action, { borderColor: colors.border }, idx === actions.length - 1 && { borderBottomWidth: 0 }]} onPress={() => pick(a)} activeOpacity={0.75}>
            <View style={[styles.actionIcon, { backgroundColor: a.tint + '1A' }]}>
              <Feather name={a.icon} size={20} color={a.tint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.actionLabel, { color: colors.text }]}>{a.label}</Text>
              <Text style={[styles.actionHint, { color: colors.textSecondary }]}>{a.hint}</Text>
            </View>
            <View style={[styles.actionArrow, { backgroundColor: colors.primarySoft }]}>
              <Feather name="arrow-right" size={16} color={colors.primary} />
            </View>
          </TouchableOpacity>
        ))}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  tabPill: {
    width: 46,
    height: 38,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
    marginTop: 3,
  },
  plusSlot: {
    flex: 1,
    alignItems: 'center',
  },
  plus: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 5,
    marginTop: -34,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#B7860B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    marginBottom: spacing.md,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  sheetSub: {
    fontSize: fontSize.sm,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  actionHint: {
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  actionArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
