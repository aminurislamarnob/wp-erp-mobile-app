import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeMode } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import { font } from '../../constants/fonts';
import AppHeader from '../../components/AppHeader';

interface MenuItem {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  subtitle: string;
  screen: string;
}

const MENU: MenuItem[] = [
  { icon: 'mic',         label: 'Daily Standup',   subtitle: 'Your daily standup meeting log', screen: 'MoreStandup' },
  { icon: 'clock',       label: 'Attendance',      subtitle: 'View your attendance',           screen: 'MoreAttendance' },
  { icon: 'credit-card', label: 'Payment Request', subtitle: 'Submit reimbursements',          screen: 'MoreReimbursement' },
  { icon: 'bell',        label: 'Announcement',    subtitle: 'Read all Announcement',          screen: 'MoreAnnouncements' },
  { icon: 'users',       label: 'People',          subtitle: 'View all Employees',             screen: 'MoreTeamDirectory' },
];

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light',  label: 'Light' },
  { value: 'dark',   label: 'Dark' },
];

function themeModeLabel(mode: ThemeMode): string {
  if (mode === 'system') return 'System Default';
  if (mode === 'light') return 'Light';
  return 'Dark';
}

function themeIcon(mode: ThemeMode): keyof typeof Feather.glyphMap {
  if (mode === 'light') return 'sun';
  if (mode === 'dark') return 'moon';
  return 'smartphone';
}

const SELECTOR_HEIGHT = 60;

export default function MoreScreen() {
  const { colors, mode, setMode } = useTheme();
  const { logout } = useAuth();
  const navigation = useNavigation<any>();
  const s = useStyles();

  const [expanded, setExpanded] = useState(false);
  const animHeight = useRef(new Animated.Value(0)).current;
  const animOpacity = useRef(new Animated.Value(0)).current;
  const chevronAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (expanded) {
      Animated.parallel([
        Animated.spring(animHeight, {
          toValue: SELECTOR_HEIGHT,
          useNativeDriver: false,
          bounciness: 4,
          speed: 14,
        }),
        Animated.timing(animOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: false,
        }),
        Animated.spring(chevronAnim, {
          toValue: 1,
          useNativeDriver: true,
          bounciness: 6,
          speed: 16,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(animOpacity, {
          toValue: 0,
          duration: 120,
          useNativeDriver: false,
        }),
        Animated.timing(animHeight, {
          toValue: 0,
          duration: 200,
          useNativeDriver: false,
        }),
        Animated.spring(chevronAnim, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 6,
          speed: 16,
        }),
      ]).start();
    }
  }, [expanded]);

  const chevronRotate = chevronAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <View style={[s.container, { backgroundColor: colors.background }]}>
      <AppHeader title="More" subtitle="Tools, preferences and account" />

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.card}>
          {MENU.map((item, index) => (
            <React.Fragment key={item.screen}>
              {index > 0 && <View style={s.divider} />}
              <TouchableOpacity
                style={s.row}
                onPress={() => navigation.navigate(item.screen)}
                activeOpacity={0.7}
              >
                <View style={[s.iconBadge, { backgroundColor: colors.primary + '1A' }]}>
                  <Feather name={item.icon} size={20} color={colors.primary} />
                </View>
                <View style={s.rowText}>
                  <Text style={[s.label, { color: colors.text }]}>{item.label}</Text>
                  <Text style={[s.subtitle, { color: colors.textSecondary }]}>{item.subtitle}</Text>
                </View>
                <View style={s.arrowBtn}>
                  <Feather name="arrow-right" size={16} color={colors.primary} />
                </View>
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>

        <View style={s.card}>
          {/* Theme */}
          <TouchableOpacity
            style={s.row}
            onPress={() => setExpanded((v) => !v)}
            activeOpacity={0.7}
          >
            <View style={[s.iconBadge, { backgroundColor: colors.primary + '1A' }]}>
              <Feather name={themeIcon(mode)} size={20} color={colors.primary} />
            </View>
            <View style={s.rowText}>
              <Text style={[s.label, { color: colors.text }]}>Theme</Text>
              <Text style={[s.subtitle, { color: colors.textSecondary }]}>{themeModeLabel(mode)}</Text>
            </View>
            <Animated.View style={[s.arrowBtn, { transform: [{ rotate: chevronRotate }] }]}>
              <Feather name="chevron-down" size={16} color={colors.primary} />
            </Animated.View>
          </TouchableOpacity>

          <Animated.View style={{ height: animHeight, opacity: animOpacity, overflow: 'hidden' }}>
            <View style={s.themeSelector}>
              {THEME_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    s.themeOption,
                    opt.value === mode
                      ? { backgroundColor: colors.primary }
                      : { backgroundColor: 'transparent' },
                  ]}
                  onPress={() => setMode(opt.value)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      s.themeOptionText,
                      opt.value === mode
                        ? { color: '#fff', ...font('700') }
                        : { color: colors.primary, ...font('600') },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          <View style={s.divider} />

          {/* Security */}
          <TouchableOpacity
            style={s.row}
            onPress={() => navigation.navigate('MoreSettings')}
            activeOpacity={0.7}
          >
            <View style={[s.iconBadge, { backgroundColor: colors.primary + '1A' }]}>
              <Feather name="shield" size={20} color={colors.primary} />
            </View>
            <View style={s.rowText}>
              <Text style={[s.label, { color: colors.text }]}>Security</Text>
              <Text style={[s.subtitle, { color: colors.textSecondary }]}>Manage your account security</Text>
            </View>
            <View style={s.arrowBtn}>
              <Feather name="arrow-right" size={16} color={colors.primary} />
            </View>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          {/* Logout */}
          <TouchableOpacity style={s.row} onPress={logout} activeOpacity={0.7}>
            <View style={[s.iconBadge, { backgroundColor: colors.error + '1A' }]}>
              <Feather name="log-out" size={20} color={colors.error} />
            </View>
            <View style={s.rowText}>
              <Text style={[s.label, { color: colors.error }]}>Logout</Text>
              <Text style={[s.subtitle, { color: colors.textSecondary }]}>Sign out of your account</Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1 },
    scroll: { flex: 1 },
    content: {
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xl * 3,
      gap: 14,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      ...cardShadow(colors),
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
    },
    iconBadge: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 14,
    },
    rowText: { flex: 1, marginRight: spacing.sm },
    label: {
      fontSize: 15,
      fontWeight: '700',
      marginBottom: 2,
    },
    subtitle: { fontSize: 13 },
    arrowBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
      marginLeft: 44 + 14,
    },
    themeSelector: {
      flexDirection: 'row',
      marginBottom: 12,
      padding: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.primarySoft,
    },
    themeOption: {
      flex: 1,
      paddingVertical: 10,
      alignItems: 'center',
      borderRadius: radius.pill,
    },
    themeOptionText: {
      fontSize: fontSize.sm,
    },
  }), [colors]);
}
