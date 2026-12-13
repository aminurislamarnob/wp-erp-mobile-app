import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { getAnnouncementDetail } from '../../api/endpoints';
import { Announcement } from '../../types';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';

export default function AnnouncementDetailScreen() {
  const route = useRoute<any>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useStyles();
  const { announcementId } = route.params;

  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const data = await getAnnouncementDetail(user.id, announcementId);
        setAnnouncement(data);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, [announcementId]);

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Announcement" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!announcement) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Announcement" />
        <View style={styles.center}>
          <Feather name="alert-circle" size={48} color={colors.textLight} />
          <Text style={styles.errorText}>Could not load announcement</Text>
        </View>
      </View>
    );
  }

  function formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  function stripHtml(html: string): string {
    return html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#039;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  return (
    <View style={styles.container}>
    <AppHeader showBack title="Announcement" />
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.iconTile}>
          <Feather name="volume-2" size={20} color={colors.primary} />
        </View>
        <Text style={styles.title}>{announcement.title}</Text>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Feather name="user" size={13} color={colors.textSecondary} />
            <Text style={styles.metaText}>{announcement.author}</Text>
          </View>
          <View style={styles.metaItem}>
            <Feather name="calendar" size={13} color={colors.textSecondary} />
            <Text style={styles.metaText}>{formatDate(announcement.date)}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Body */}
        <Text style={styles.bodyText}>{stripHtml(announcement.body)}</Text>
      </View>
    </ScrollView>
    </View>
  );
}

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.xs,
      paddingBottom: spacing.xl * 2,
    },
    center: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: spacing.md,
    },
    errorText: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
    },

    // Reading card
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      ...cardShadow(colors),
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    title: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.3,
      lineHeight: 28,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: spacing.md,
      rowGap: spacing.xs,
      marginTop: spacing.sm,
    },
    metaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    metaText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
      marginVertical: 18,
    },
    bodyText: {
      fontSize: 15,
      color: colors.text,
      lineHeight: 24,
    },
  }), [colors]);
}
