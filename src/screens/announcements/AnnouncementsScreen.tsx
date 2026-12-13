import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../components/Toast';
import { getMyAnnouncements } from '../../api/endpoints';
import { Announcement } from '../../types';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';

export default function AnnouncementsScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const toast = useToast();
  const styles = useStyles();

  const ACCENT_COLORS = [colors.primary, colors.success, colors.warning, colors.info, colors.error];

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadAnnouncements = useCallback(async (pageNum = 1, append = false) => {
    if (!user) return;
    try {
      const res = await getMyAnnouncements(user.id, pageNum, 15);
      if (append) {
        setAnnouncements((prev) => [...prev, ...res.data]);
      } else {
        setAnnouncements(res.data);
      }
      setTotalPages(res.totalPages);
      setPage(pageNum);
    } catch (err: any) {
      toast.error('Load Failed', err?.message || 'Failed to load announcements');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadAnnouncements(1).finally(() => setLoading(false));
    }, [loadAnnouncements])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadAnnouncements(1);
    setRefreshing(false);
  }

  async function onLoadMore() {
    if (loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    await loadAnnouncements(page + 1, true);
    setLoadingMore(false);
  }

  function formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, ' ').trim();
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Announcements" subtitle="News and updates from your team" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
    <AppHeader showBack title="Announcements" subtitle="News and updates from your team" />
    <FlatList
      style={{ flex: 1 }}
      data={announcements}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      onEndReached={onLoadMore}
      onEndReachedThreshold={0.3}
      renderItem={({ item, index }) => {
        const tint = ACCENT_COLORS[index % ACCENT_COLORS.length];
        return (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('AnnouncementDetail', { announcementId: item.id })}
          >
            <View style={[styles.iconTile, { backgroundColor: tint + '1A' }]}>
              <Feather name="volume-2" size={20} color={tint} />
            </View>
            <View style={styles.cardContent}>
              <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.cardDate}>{formatDate(item.date)}</Text>
                {item.author ? (
                  <>
                    <View style={styles.metaDot} />
                    <Text style={styles.authorText} numberOfLines={1}>{item.author}</Text>
                  </>
                ) : null}
              </View>
              {item.body ? (
                <Text style={styles.cardBody} numberOfLines={2}>
                  {stripHtml(item.body)}
                </Text>
              ) : null}
            </View>
            <View style={styles.arrowBtn}>
              <Feather name="arrow-right" size={16} color={colors.primary} />
            </View>
          </TouchableOpacity>
        );
      }}
      ListEmptyComponent={
        <View style={styles.empty}>
          <View style={styles.emptyTile}>
            <Feather name="volume-x" size={28} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>No announcements</Text>
          <Text style={styles.emptyText}>New updates from your team will show up here.</Text>
        </View>
      }
      ListFooterComponent={
        loadingMore ? (
          <ActivityIndicator color={colors.primary} style={{ paddingVertical: spacing.md }} />
        ) : null
      }
    />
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
    center: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    list: {
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.xs,
      paddingBottom: 40,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 18,
      marginBottom: 14,
      flexDirection: 'row',
      alignItems: 'center',
      ...cardShadow(colors),
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
      alignSelf: 'flex-start',
    },
    cardContent: {
      flex: 1,
      marginRight: spacing.sm,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 3,
    },
    cardDate: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    metaDot: {
      width: 3,
      height: 3,
      borderRadius: 2,
      backgroundColor: colors.textLight,
      marginHorizontal: 6,
    },
    authorText: {
      flexShrink: 1,
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    cardBody: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
      marginTop: 6,
    },
    arrowBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    empty: {
      alignItems: 'center',
      paddingVertical: spacing.xl * 3,
      paddingHorizontal: spacing.lg,
    },
    emptyTile: {
      width: 64,
      height: 64,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyTitle: {
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    emptyText: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
      marginTop: spacing.xs,
      textAlign: 'center',
    },
  }), [colors]);
}
