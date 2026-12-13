import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { spacing, fontSize } from '../constants/theme';

interface AppHeaderProps {
  showBack?: boolean;
  title?: string;
}

export default function AppHeader({ showBack, title }: AppHeaderProps) {
  const { employee } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const isHome = !showBack && !title;

  // Every screen except the home dashboard gets a back arrow. It pops the
  // current stack when there is somewhere to pop to; on a tab's root page
  // (Leave, Attendance, Profile, More) or a page opened directly on the
  // web, it returns to the Dashboard instead.
  const navState = navigation.getState?.();
  const canPop = navState?.type === 'stack' && (navState.index ?? 0) > 0;
  const backVisible = !isHome;
  const handleBack = () => {
    if (canPop) navigation.goBack();
    else navigation.navigate('Dashboard');
  };

  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, spacing.md) + spacing.sm, backgroundColor: colors.primary }]}>
      {/* Left side */}
      <View style={styles.left}>
        {backVisible && (
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backBtn}
            activeOpacity={0.7}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Feather name="arrow-left" size={22} color="#fff" />
          </TouchableOpacity>
        )}

        {isHome ? (
          /* Home: avatar + name + designation */
          <>
            <TouchableOpacity onPress={() => navigation.navigate('Profile')} activeOpacity={0.85}>
              {employee?.avatar_url ? (
                <Image source={{ uri: employee.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.primaryDark }]}>
                  <Text style={styles.avatarInitial}>{employee?.first_name?.[0] || 'E'}</Text>
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.profileInfo}>
              <Text style={styles.name} numberOfLines={1}>{employee?.full_name || 'Employee'}</Text>
              <Text style={styles.designation} numberOfLines={1}>
                {employee?.designation?.title ?? ''}
              </Text>
            </View>
          </>
        ) : (
          /* Inner screen: page title */
          <Text style={styles.pageTitle} numberOfLines={1}>{title ?? ''}</Text>
        )}
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  backBtn: {
    marginRight: spacing.sm,
    padding: 4,
  },

  // Home profile
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  avatarFallback: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#fff',
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  profileInfo: {
    marginLeft: spacing.sm,
    flex: 1,
  },
  name: {
    color: '#fff',
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  designation: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: fontSize.xs,
    marginTop: 1,
  },

  // Inner page title
  pageTitle: {
    color: '#fff',
    fontSize: fontSize.lg,
    fontWeight: '700',
  },

});
