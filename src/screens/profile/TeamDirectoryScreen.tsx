import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { getTeamDirectory } from '../../api/endpoints';
import { Employee } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import { Feather } from '@expo/vector-icons';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';
import { ScrollView } from 'react-native';

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    searchWrap: {
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.xs,
      paddingBottom: spacing.sm,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 52,
      paddingHorizontal: spacing.md + 2,
      ...cardShadow(colors),
    },
    searchInput: {
      flex: 1,
      marginLeft: spacing.sm + 2,
      paddingVertical: spacing.sm + 2,
      fontSize: fontSize.sm + 1,
      color: colors.text,
    },
    center: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: spacing.xl * 2,
    },
    list: {
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xl * 2,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingVertical: 14,
      paddingHorizontal: 16,
      marginBottom: 12,
      ...cardShadow(colors),
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
    },
    avatarPlaceholder: {
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarText: {
      color: colors.primary,
      fontSize: fontSize.lg,
      fontWeight: '800',
    },
    itemInfo: {
      marginLeft: 14,
      flex: 1,
    },
    itemName: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    itemSub: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 3,
    },
    emptyText: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
    },
  }), [colors]);
}

export default function TeamDirectoryScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadData = useCallback(
    async (pageNum = 1, searchTerm?: string) => {
      try {
        const result = await getTeamDirectory(pageNum, 20, searchTerm || undefined);
        if (pageNum === 1) {
          setEmployees(result.data);
        } else {
          setEmployees((prev) => [...prev, ...result.data]);
        }
        setTotalPages(result.totalPages);
        setPage(pageNum);
      } catch {
        // ignore
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(true);
      loadData(1, search);
    }, 400);
    return () => clearTimeout(timeout);
  }, [search]);

  function loadMore() {
    if (loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    loadData(page + 1, search || undefined);
  }

  function renderItem({ item }: { item: Employee }) {
    return (
      <View style={styles.item}>
        {item.avatar_url ? (
          <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Text style={styles.avatarText}>{item.first_name?.[0] || '?'}</Text>
          </View>
        )}
        <View style={styles.itemInfo}>
          <Text style={styles.itemName}>{item.full_name}</Text>
          <Text style={styles.itemSub}>
            {item.designation?.title || ''}
            {item.department ? ` · ${item.department.title}` : ''}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader showBack title="Team Directory" subtitle="Find your colleagues" />
      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
        <Feather name="search" size={18} color={colors.textLight} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name..."
          placeholderTextColor={colors.textLight}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        </View>
      </View>

      {loading ? (
        <ScrollView contentContainerStyle={styles.list}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <View key={i} style={styles.item}>
              <Skeleton width={48} height={48} radius={24} />
              <View style={styles.itemInfo}>
                <Skeleton width={140} height={14} />
                <Skeleton width={180} height={12} style={{ marginTop: 4 }} />
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <FlatList
          data={employees}
          keyExtractor={(item) => String(item.user_id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator color={colors.primary} style={{ paddingVertical: spacing.md }} />
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>
                {search ? 'No employees found' : 'No team members yet'}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
