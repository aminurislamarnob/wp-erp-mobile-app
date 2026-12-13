import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../components/Toast';
import {
  getMyLeaveRequests,
  getMyPendingLeaves,
  getMyRejectedLeaves,
  getMyLeaveBalance,
  getHolidays,
} from '../../api/endpoints';
import { LeaveRequest, Holiday } from '../../types';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';

type TabKey = 'requests' | 'balance' | 'holidays';
type StatusFilter = 'pending' | 'approved' | 'rejected';

const STATUS_FILTERS: { key: StatusFilter; label: string; value?: number }[] = [
  { key: 'approved', label: 'Approved', value: 1 },
  { key: 'pending', label: 'Pending', value: 2 },
  { key: 'rejected', label: 'Rejected', value: 3 },
];

function SkeletonRequestCard() {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Skeleton width={44} height={44} radius={14} />
        <View style={styles.cardHeaderText}>
          <Skeleton width="65%" height={16} />
          <Skeleton width="50%" height={13} style={{ marginTop: 6 }} />
        </View>
        <Skeleton width={68} height={22} radius={11} />
      </View>
      <Skeleton width="85%" height={14} style={{ marginTop: spacing.sm + 4 }} />
      <View style={styles.cardFooter}>
        <Skeleton width={72} height={12} />
        <Skeleton width={32} height={32} radius={16} style={{ marginLeft: spacing.sm }} />
      </View>
    </View>
  );
}

function SkeletonBalanceCard() {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.balanceHeader}>
        <Skeleton width={44} height={44} radius={14} />
        <Skeleton width={120} height={16} style={{ marginLeft: spacing.sm + 4 }} />
      </View>
      <Skeleton width={70} height={34} radius={10} />
      <Skeleton width={90} height={13} style={{ marginTop: 6, marginBottom: spacing.md }} />
      <Skeleton width="100%" height={8} radius={4} />
      <View style={[styles.balanceRow, { marginTop: spacing.md }]}>
        {[1, 2].map((i) => (
          <View key={i} style={styles.balanceStat}>
            <Skeleton width={30} height={18} />
            <Skeleton width={50} height={12} style={{ marginTop: 4 }} />
          </View>
        ))}
      </View>
    </View>
  );
}

function SkeletonHolidayCard() {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.holidayRow}>
        <Skeleton width={44} height={44} radius={14} />
        <View style={{ flex: 1, marginLeft: spacing.sm + 6 }}>
          <Skeleton width="60%" height={16} />
          <View style={[styles.dateRow, { marginTop: 6 }]}>
            <Skeleton width={12} height={12} radius={6} />
            <Skeleton width={100} height={13} />
          </View>
        </View>
      </View>
    </View>
  );
}

const GUTTER = spacing.md + 4;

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

    // Segmented tabs
    tabBarWrap: {
      paddingHorizontal: GUTTER,
      paddingTop: spacing.xs,
    },
    tabBar: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: radius.pill,
      padding: 5,
      ...cardShadow(colors),
    },
    tab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
      borderRadius: radius.pill,
    },
    tabActive: {
      backgroundColor: colors.primary,
    },
    tabText: {
      fontSize: fontSize.sm,
      color: colors.primary,
      fontWeight: '600',
    },
    tabTextActive: {
      color: '#fff',
      fontWeight: '700',
    },

    // Filter chips
    filterRow: {
      flexDirection: 'row',
      paddingHorizontal: GUTTER,
      paddingTop: spacing.md,
      paddingBottom: spacing.xs,
    },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.primarySoft,
      marginRight: spacing.sm,
    },
    chipActive: {
      backgroundColor: colors.primary,
    },
    chipText: {
      fontSize: 13,
      color: colors.primary,
      fontWeight: '600',
    },
    chipTextActive: {
      color: '#fff',
      fontWeight: '700',
    },

    // List
    list: {
      paddingHorizontal: GUTTER,
      paddingTop: spacing.md,
      paddingBottom: 110,
    },

    // Card
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 18,
      marginBottom: 14,
      ...cardShadow(colors),
    },
    cardPast: {
      opacity: 0.55,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    cardHeaderText: {
      flex: 1,
      marginLeft: spacing.sm + 4,
      marginRight: spacing.sm,
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    policyName: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    badge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    badgeText: {
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 4,
    },
    dateText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    daysBadge: {
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.pill,
    },
    daysText: {
      fontSize: fontSize.xs,
      fontWeight: '700',
      color: colors.primary,
    },
    reason: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
      lineHeight: 20,
      marginTop: spacing.sm + 4,
    },
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      paddingTop: spacing.sm + 4,
      marginTop: spacing.sm + 6,
    },
    viewDetail: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.primary,
      marginRight: spacing.sm,
    },
    arrowCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },

    // Balance (stat tile)
    balanceHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    balancePolicyName: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      marginLeft: spacing.sm + 4,
    },
    balanceBig: {
      fontSize: 36,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
    },
    balanceBigLabel: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
      marginBottom: spacing.md,
    },
    progressBarBg: {
      height: 8,
      backgroundColor: colors.primarySoft,
      borderRadius: radius.pill,
      overflow: 'hidden',
    },
    progressBarFill: {
      height: 8,
      borderRadius: radius.pill,
    },
    balanceRow: {
      flexDirection: 'row',
      marginTop: spacing.md,
      gap: spacing.lg,
    },
    balanceStat: {
      alignItems: 'flex-start',
    },
    balanceValue: {
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.text,
    },
    balanceLabel: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
      marginTop: 2,
    },

    // Holiday
    holidayRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    holidayInfo: {
      flex: 1,
      marginLeft: spacing.sm + 6,
    },
    holidayName: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    holidayDate: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    holidayDesc: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
      lineHeight: 17,
      marginTop: 6,
    },
    textPast: {
      color: colors.textLight,
    },

    // Empty
    empty: {
      alignItems: 'center',
      paddingVertical: spacing.xl * 3,
      gap: spacing.md,
    },
    emptyText: {
      fontSize: fontSize.md,
      color: colors.textSecondary,
      fontWeight: '600',
    },

    // FAB
    fab: {
      position: 'absolute',
      bottom: GUTTER,
      right: GUTTER,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      ...cardShadow(colors, 'raised'),
    },
  }), [colors]);
}

export default function LeaveScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useStyles();
  const toast = useToast();

  const STATUS_MAP: Record<number, { label: string; color: string }> = {
    1: { label: 'Approved', color: colors.success },
    2: { label: 'Pending', color: colors.warning },
    3: { label: 'Rejected', color: colors.error },
  };

  const [activeTab, setActiveTab] = useState<TabKey>('requests');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('approved');
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRequests = useCallback(async () => {
    if (!user) return;
    try {
      let result;
      if (statusFilter === 'pending') {
        result = await getMyPendingLeaves(user.id);
      } else if (statusFilter === 'rejected') {
        result = await getMyRejectedLeaves(user.id);
      } else {
        const all = await getMyLeaveRequests(user.id);
        const filter = STATUS_FILTERS.find((f) => f.key === statusFilter);
        const filterValue = filter?.value;
        result = filterValue !== undefined ? all.filter((r) => r.status === filterValue) : all;
      }
      setRequests(result);
    } catch (err: any) {
      toast.error('Load Failed', err?.message || 'Failed to load leave requests');
    }
  }, [user, statusFilter]);

  const loadBalances = useCallback(async () => {
    if (!user) return;
    try {
      const data = await getMyLeaveBalance(user.id);
      setBalances(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setBalances([]);
      toast.error('Load Failed', err?.message || 'Failed to load leave balance');
    }
  }, [user]);

  const loadHolidays = useCallback(async () => {
    try {
      const data = await getHolidays();
      // Sort upcoming first
      const today = new Date().toISOString().split('T')[0];
      const sorted = data.sort((a, b) => {
        const aUpcoming = a.start_date >= today ? 0 : 1;
        const bUpcoming = b.start_date >= today ? 0 : 1;
        if (aUpcoming !== bUpcoming) return aUpcoming - bUpcoming;
        return a.start_date.localeCompare(b.start_date);
      });
      setHolidays(sorted);
    } catch {
      setHolidays([]);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    if (activeTab === 'requests') await loadRequests();
    else if (activeTab === 'balance') await loadBalances();
    else if (activeTab === 'holidays') await loadHolidays();
    setLoading(false);
  }, [activeTab, loadRequests, loadBalances, loadHolidays]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Leave" subtitle="Your requests and balance" />
      {/* Tabs */}
      <View style={styles.tabBarWrap}>
        <View style={styles.tabBar}>
          {(['requests', 'balance', 'holidays'] as TabKey[]).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Feather
                name={tab === 'requests' ? 'file-text' : tab === 'balance' ? 'pie-chart' : 'sun'}
                size={15}
                color={activeTab === tab ? '#fff' : colors.primary}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab === 'requests' ? 'Requests' : tab === 'balance' ? 'Balance' : 'Holidays'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Status filter chips (requests tab only) */}
      {activeTab === 'requests' && (
        <View style={styles.filterRow}>
          {STATUS_FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, statusFilter === f.key && styles.chipActive]}
              onPress={() => setStatusFilter(f.key)}
            >
              <Text style={[styles.chipText, statusFilter === f.key && styles.chipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Content */}
      {loading ? (
        <ScrollView contentContainerStyle={styles.list}>
          {activeTab === 'requests'
            ? [1, 2, 3, 4, 5].map((i) => <SkeletonRequestCard key={i} />)
            : activeTab === 'balance'
            ? [1, 2, 3, 4, 5].map((i) => <SkeletonBalanceCard key={i} />)
            : [1, 2, 3, 4, 5, 6, 7, 8].map((i) => <SkeletonHolidayCard key={i} />)}
        </ScrollView>
      ) : activeTab === 'requests' ? (
        <FlatList
          data={requests}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <RequestCard
              item={item}
              statusMap={STATUS_MAP}
              onPress={() => navigation.navigate('LeaveDetail', { requestId: item.id, source: statusFilter })}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="inbox" size={48} color={colors.textLight} />
              <Text style={styles.emptyText}>No leave requests</Text>
            </View>
          }
        />
      ) : activeTab === 'balance' ? (
        <FlatList
          data={balances}
          keyExtractor={(_, i) => String(i)}
          renderItem={({ item }) => <BalanceCard item={item} />}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="pie-chart" size={48} color={colors.textLight} />
              <Text style={styles.emptyText}>No leave balance data</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={holidays}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <HolidayCard item={item} />}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="sun" size={48} color={colors.textLight} />
              <Text style={styles.emptyText}>No holidays found</Text>
            </View>
          }
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('NewLeaveRequest')}
        activeOpacity={0.85}
      >
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

// ─── Request Card ───

function RequestCard({ item, statusMap, onPress }: { item: LeaveRequest; statusMap: Record<number, { label: string; color: string }>; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const status = statusMap[Number(item.status)] || statusMap[2];
  const startDate = formatDate(item.start_date);
  const endDate = formatDate(item.end_date);
  const days = getDayCount(item.start_date, item.end_date);
  const policyColor = item.policy?.color || colors.primary;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconTile, { backgroundColor: policyColor + '1A' }]}>
          <Feather name="calendar" size={20} color={policyColor} />
        </View>
        <View style={styles.cardHeaderText}>
          <Text style={styles.policyName} numberOfLines={1}>{item.policy?.name || 'Leave Request'}</Text>
          <View style={styles.dateRow}>
            <Text style={styles.dateText}>{startDate} — {endDate}</Text>
            <View style={styles.daysBadge}>
              <Text style={styles.daysText}>{days}d</Text>
            </View>
          </View>
        </View>
        <View style={[styles.badge, { backgroundColor: status.color + '1A' }]}>
          <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>
      {item.reason ? (
        <Text style={styles.reason} numberOfLines={2}>{item.reason}</Text>
      ) : null}
      <View style={styles.cardFooter}>
        <Text style={styles.viewDetail}>View details</Text>
        <View style={styles.arrowCircle}>
          <Feather name="arrow-right" size={16} color={colors.primary} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Balance Card ───

function BalanceCard({ item }: { item: any }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const policyName = item.policy || item.policy_name || 'Leave Policy';
  const total = Number(item.entitlement || item.total || 0);
  const used = Number(item.spent || 0);
  const remaining = Number(item.available ?? (total - used));
  const progress = total > 0 ? used / total : 0;
  const policyColor = item.color || colors.primary;

  return (
    <View style={styles.card}>
      <View style={styles.balanceHeader}>
        <View style={[styles.iconTile, { backgroundColor: colors.primarySoft }]}>
          <Feather name="pie-chart" size={20} color={colors.primary} />
        </View>
        <Text style={styles.balancePolicyName} numberOfLines={1}>{policyName}</Text>
      </View>

      <Text style={styles.balanceBig}>{remaining}</Text>
      <Text style={styles.balanceBigLabel}>Days remaining</Text>

      {/* Progress bar */}
      <View style={styles.progressBarBg}>
        <View
          style={[
            styles.progressBarFill,
            { width: `${Math.min(progress * 100, 100)}%`, backgroundColor: policyColor },
          ]}
        />
      </View>

      <View style={styles.balanceRow}>
        <View style={styles.balanceStat}>
          <Text style={styles.balanceValue}>{total}</Text>
          <Text style={styles.balanceLabel}>Entitled</Text>
        </View>
        <View style={styles.balanceStat}>
          <Text style={[styles.balanceValue, { color: colors.error }]}>{used}</Text>
          <Text style={styles.balanceLabel}>Used</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Holiday Card ───

function HolidayCard({ item }: { item: Holiday }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const today = new Date().toISOString().split('T')[0];
  const isPast = item.end_date < today;
  const isUpcoming = item.start_date > today;
  const startDate = formatDate(item.start_date);
  const endDate = item.end_date !== item.start_date ? formatDate(item.end_date) : null;
  const days = getDayCount(item.start_date, item.end_date);

  return (
    <View style={[styles.card, isPast && styles.cardPast]}>
      <View style={styles.holidayRow}>
        <View style={[styles.iconTile, { backgroundColor: (isUpcoming ? colors.warning : colors.textLight) + '1A' }]}>
          <Feather name="sun" size={20} color={isUpcoming ? colors.warning : colors.textLight} />
        </View>
        <View style={styles.holidayInfo}>
          <Text style={[styles.holidayName, isPast && styles.textPast]} numberOfLines={1}>{item.name}</Text>
          <View style={styles.dateRow}>
            <Feather name="calendar" size={13} color={colors.textSecondary} />
            <Text style={styles.holidayDate}>
              {startDate}{endDate ? ` — ${endDate}` : ''}
            </Text>
            {days > 1 && (
              <View style={styles.daysBadge}>
                <Text style={styles.daysText}>{days}d</Text>
              </View>
            )}
          </View>
          {item.description ? (
            <Text style={styles.holidayDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

// ─── Helpers ───

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getDayCount(start: string, end: string): number {
  const s = new Date(start + 'T00:00:00');
  const e = new Date(end + 'T00:00:00');
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
}
