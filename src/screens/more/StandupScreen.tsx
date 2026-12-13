import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { getMyStandupLog, checkStandupPermission, StandupLog, StandupSummary } from '../../api/endpoints';
import { spacing, fontSize, radius, cardShadow, ThemeColors } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';

const H_PAD = spacing.md + 4;

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: H_PAD, paddingTop: spacing.sm, paddingBottom: spacing.xl * 3 },

    // Month nav (pill)
    monthNav: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: radius.pill,
      padding: 5,
      marginBottom: 14,
      ...cardShadow(colors),
    },
    monthLabel: {
      fontSize: fontSize.md,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    navBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    navBtnDisabled: {
      backgroundColor: 'transparent',
    },

    // Stat tiles
    summaryRow: {
      flexDirection: 'row',
      gap: spacing.sm + 2,
      marginBottom: 14,
    },
    summaryCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 14,
      ...cardShadow(colors),
    },
    statTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: spacing.sm + 2,
    },
    summaryCount: {
      fontSize: 32,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
    },
    summaryLabel: {
      fontSize: 13,
      color: colors.textSecondary,
    },

    // Attendance % card
    attendanceCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      marginBottom: spacing.lg,
      ...cardShadow(colors),
    },
    attendanceRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm + 4,
    },
    attendanceTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    attendanceSub: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },
    attendancePct: {
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: -0.5,
    },
    progressTrack: {
      height: 10,
      backgroundColor: colors.primarySoft,
      borderRadius: radius.pill,
      overflow: 'hidden',
    },
    progressFill: {
      height: 10,
      borderRadius: radius.pill,
    },

    // Log list
    sectionTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
      marginBottom: spacing.sm + 4,
    },
    tableCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingHorizontal: 18,
      paddingVertical: 4,
      ...cardShadow(colors),
    },
    tableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      gap: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    tableRowLast: {
      borderBottomWidth: 0,
    },
    dayTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    rowBody: { flex: 1 },
    cellDate: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    cellDay: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 1,
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    statusText: {
      fontSize: fontSize.xs,
      fontWeight: '700',
      textTransform: 'capitalize',
    },

    emptyBox: {
      alignItems: 'center',
      paddingVertical: spacing.xl * 2,
      gap: spacing.sm,
    },
    emptyIcon: {
      width: 56,
      height: 56,
      borderRadius: 18,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 13,
      color: colors.textSecondary,
    },

    fab: {
      position: 'absolute',
      bottom: 20,
      right: 20,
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

type Tint = 'success' | 'error' | 'primary';

const STATUS_TINT: Record<string, Tint> = {
  present: 'success',
  absent: 'error',
  leave: 'primary',
};

function statusIcon(status: string): 'check-circle' | 'x-circle' | 'sun' {
  if (status === 'present') return 'check-circle';
  if (status === 'leave') return 'sun';
  return 'x-circle';
}

function tintFor(colors: ThemeColors, status: string): string {
  return colors[STATUS_TINT[status] ?? 'error'];
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getMonthLabel(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getDayName(dateStr: string): string {
  return DAY_NAMES[new Date(dateStr + 'T00:00:00').getDay()];
}

// ─── Skeleton ───

function SkeletonStandup() {
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.content} scrollEnabled={false}>
      {/* Month nav skeleton */}
      <View style={styles.monthNav}>
        <Skeleton width={40} height={40} radius={20} />
        <Skeleton width={140} height={18} radius={6} />
        <Skeleton width={40} height={40} radius={20} />
      </View>

      {/* Stat tiles skeleton */}
      <View style={styles.summaryRow}>
        {[1, 2, 3].map((i) => (
          <View key={i} style={[styles.summaryCard, { gap: spacing.sm }]}>
            <Skeleton width={44} height={44} radius={14} />
            <Skeleton width={40} height={28} radius={6} />
            <Skeleton width={56} height={11} radius={6} />
          </View>
        ))}
      </View>

      {/* Attendance % card skeleton */}
      <View style={styles.attendanceCard}>
        <View style={styles.attendanceRow}>
          <Skeleton width={140} height={16} radius={6} />
          <Skeleton width={56} height={26} radius={6} />
        </View>
        <Skeleton width="100%" height={10} radius={5} />
      </View>

      <Skeleton width={110} height={18} radius={6} style={{ marginBottom: spacing.sm + 4 }} />

      {/* List skeleton */}
      <View style={styles.tableCard}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <View key={i} style={styles.tableRow}>
            <Skeleton width={44} height={44} radius={14} />
            <View style={{ flex: 1, gap: 6 }}>
              <Skeleton width={72} height={14} radius={6} />
              <Skeleton width={48} height={11} radius={6} />
            </View>
            <Skeleton width={64} height={22} radius={11} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

// ─── Main ───

export default function StandupScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<any>();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [summary, setSummary] = useState<StandupSummary | null>(null);
  const [logs, setLogs] = useState<StandupLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [canManage, setCanManage] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const monthStr = `${year}-${String(month).padStart(2, '0')}`;
      const res = await getMyStandupLog({ month: monthStr });
      setSummary(res.summary);
      setLogs(res.logs);
    } catch {
      setSummary({ present: 0, absent: 0, leave: 0, total: 0 });
      setLogs([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [year, month]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    checkStandupPermission().then(setCanManage);
  }, []);

  function prevMonth() {
    if (month === 1) { setYear(y => y - 1); setMonth(12); }
    else setMonth(m => m - 1);
  }

  function nextMonth() {
    const n = new Date();
    if (year > n.getFullYear() || (year === n.getFullYear() && month >= n.getMonth() + 1)) return;
    if (month === 12) { setYear(y => y + 1); setMonth(1); }
    else setMonth(m => m + 1);
  }

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;

  return (
    <View style={styles.container}>
      <AppHeader showBack title="Daily Standup" subtitle="Your monthly attendance log" />

      {loading ? (
        <SkeletonStandup />

      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />}
        >
          {/* Month navigation */}
          <View style={styles.monthNav}>
            <TouchableOpacity style={styles.navBtn} onPress={prevMonth}>
              <Feather name="chevron-left" size={20} color={colors.primary} />
            </TouchableOpacity>
            <Text style={styles.monthLabel}>{getMonthLabel(year, month)}</Text>
            <TouchableOpacity
              style={[styles.navBtn, isCurrentMonth && styles.navBtnDisabled]}
              onPress={nextMonth}
              disabled={isCurrentMonth}
            >
              <Feather name="chevron-right" size={20} color={isCurrentMonth ? colors.textLight : colors.primary} />
            </TouchableOpacity>
          </View>

          {/* Summary stat tiles */}
          {summary && (
            <>
              <View style={styles.summaryRow}>
                {([
                  { key: 'present', label: 'Present', icon: 'check-circle', value: summary.present },
                  { key: 'absent', label: 'Absent', icon: 'x-circle', value: summary.absent },
                  { key: 'leave', label: 'Leave', icon: 'sun', value: summary.leave },
                ] as const).map((item) => {
                  const tint = tintFor(colors, item.key);
                  return (
                    <View key={item.key} style={styles.summaryCard}>
                      <View style={[styles.statTile, { backgroundColor: tint + '1A' }]}>
                        <Feather name={item.icon} size={20} color={tint} />
                      </View>
                      <Text style={styles.summaryCount}>{item.value}</Text>
                      <Text style={styles.summaryLabel}>{item.label}</Text>
                    </View>
                  );
                })}
              </View>

              {/* Attendance % card */}
              {(() => {
                const pct = summary.total > 0 ? Math.round((summary.present / summary.total) * 100) : 0;
                const fillColor = pct >= 75 ? colors.success : pct >= 50 ? colors.warning : colors.error;
                return (
                  <View style={styles.attendanceCard}>
                    <View style={styles.attendanceRow}>
                      <View>
                        <Text style={styles.attendanceTitle}>Attendance rate</Text>
                        <Text style={styles.attendanceSub}>{summary.present} of {summary.total} days present</Text>
                      </View>
                      <Text style={[styles.attendancePct, { color: fillColor }]}>{pct}%</Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${pct}%` as any, backgroundColor: fillColor }]} />
                    </View>
                  </View>
                );
              })()}
            </>
          )}

          {/* Log list */}
          <Text style={styles.sectionTitle}>Daily log</Text>
          <View style={styles.tableCard}>
            {logs.length === 0 ? (
              <View style={styles.emptyBox}>
                <View style={styles.emptyIcon}>
                  <Feather name="inbox" size={26} color={colors.primary} />
                </View>
                <Text style={styles.emptyText}>No records for this month</Text>
              </View>
            ) : (
              logs.map((log, i) => {
                const tint = tintFor(colors, log.status);
                return (
                  <View
                    key={log.date}
                    style={[styles.tableRow, i === logs.length - 1 && styles.tableRowLast]}
                  >
                    <View style={[styles.dayTile, { backgroundColor: tint + '1A' }]}>
                      <Feather name={statusIcon(log.status)} size={20} color={tint} />
                    </View>
                    <View style={styles.rowBody}>
                      <Text style={styles.cellDate}>{formatDate(log.date)}</Text>
                      <Text style={styles.cellDay}>{getDayName(log.date)}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: tint + '1A' }]}>
                      <Text style={[styles.statusText, { color: tint }]}>{log.status}</Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}

      {/* FAB — only for users with erp_manage_standup */}
      {canManage && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('MoreStandupForm')}
          activeOpacity={0.85}
        >
          <Feather name="plus" size={24} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}
