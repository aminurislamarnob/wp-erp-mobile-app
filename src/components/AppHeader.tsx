import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { spacing, fontSize, cardShadow } from '../constants/theme';

interface AppHeaderProps {
  showBack?: boolean;
  title?: string;
  /** Optional muted line under the title. */
  subtitle?: string;
}

function greeting(hour: number) {
  if (hour < 5) return 'Working late?';
  if (hour < 12) return 'Good morning!';
  if (hour < 17) return 'Good afternoon!';
  if (hour < 21) return 'Good evening!';
  return 'Good night!';
}

/**
 * Top bar on the lavender canvas.
 *
 * Home: "Welcome {name}," with a bold greeting and the avatar on the right.
 * Every other screen: a round back button and a large bold title. Back pops
 * the current stack when there is somewhere to pop to; on a tab's root page
 * or a page opened directly on the web it returns to the Dashboard.
 */
export default function AppHeader({ showBack, title, subtitle }: AppHeaderProps) {
  const { employee } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const isHome = !showBack && !title;

  const navState = navigation.getState?.();
  const canPop = navState?.type === 'stack' && (navState.index ?? 0) > 0;
  const handleBack = () => {
    if (canPop) navigation.goBack();
    else navigation.navigate('Dashboard');
  };

  const top = Math.max(insets.top, spacing.md) + spacing.sm;

  if (isHome) {
    const firstName = employee?.first_name || employee?.full_name?.split(' ')[0] || 'there';
    return (
      <View style={[styles.header, { paddingTop: top, backgroundColor: colors.background }]}>
        <View style={styles.homeText}>
          <Text style={[styles.welcome, { color: colors.textSecondary }]} numberOfLines={1}>
            Welcome {firstName},
          </Text>
          <Text style={[styles.homeTitle, { color: colors.text }]} numberOfLines={1}>
            {greeting(new Date().getHours())}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('Profile')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Open my profile"
          style={[styles.avatarRing, { borderColor: colors.primary }]}
        >
          {employee?.avatar_url ? (
            <Image source={{ uri: employee.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.accent }]}>
              <Text style={styles.avatarInitial}>{employee?.first_name?.[0] || 'E'}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.header, { paddingTop: top, backgroundColor: colors.background }]}>
      <TouchableOpacity
        onPress={handleBack}
        style={[styles.backBtn, { backgroundColor: colors.surface }, cardShadow(colors)]}
        activeOpacity={0.75}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Feather name="arrow-left" size={20} color={colors.primary} />
      </TouchableOpacity>
      <View style={styles.titleWrap}>
        <Text style={[styles.pageTitle, { color: colors.text }]} numberOfLines={1}>{title ?? ''}</Text>
        {subtitle ? (
          <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>{subtitle}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md + 4,
    paddingBottom: spacing.md,
  },

  // Home
  homeText: {
    flex: 1,
    marginRight: spacing.md,
  },
  welcome: {
    fontSize: fontSize.sm,
    fontWeight: '500',
  },
  homeTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  avatarRing: {
    padding: 2,
    borderRadius: 26,
    borderWidth: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarFallback: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#fff',
    fontSize: fontSize.lg,
    fontWeight: '800',
  },

  // Inner pages
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  titleWrap: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: fontSize.sm,
    marginTop: 2,
  },
});
