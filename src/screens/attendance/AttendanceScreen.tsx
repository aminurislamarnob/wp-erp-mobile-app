import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  DeviceEventEmitter,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../components/Toast';
import { useCelebration, checkInReaction, checkOutReaction, hmsToSeconds } from '../../components/Celebration';
import { PunchLoader } from '../../components/ReceiptScenes';
import {
  getSelfAttendance,
  clockInOut,
  getMyAttendanceReport,
} from '../../api/endpoints';
import { SelfAttendance, SelfAttendanceLog, AttendanceReportDay } from '../../types';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import TickingTime from '../../components/TickingTime';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';

type Tab = 'clock' | 'log' | 'report';

const TABS: { key: Tab; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { key: 'clock', label: 'Clock', icon: 'clock' },
  { key: 'log', label: 'Log', icon: 'calendar' },
  { key: 'report', label: 'Report', icon: 'bar-chart-2' },
];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function useStatusColors() {
  const { colors } = useTheme();
  return React.useMemo<Record<string, string>>(() => ({
    present: colors.success,
    absent: colors.error,
    holiday: colors.info,
    leave: '#8B5CF6',
  }), [colors]);
}

// ─── Skeleton Loaders ───

function SkeletonClockTab() {
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      {/* Time card */}
      <View style={[styles.clockCard, { alignItems: 'center' }]}>
        <Skeleton width={220} height={40} radius={10} />
        <Skeleton width={260} height={14} radius={6} style={{ marginTop: spacing.xs }} />
      </View>

      {/* Shift info */}
      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Skeleton width={36} height={36} radius={12} />
          <Skeleton width={40} height={14} />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Skeleton width={100} height={14} />
          </View>
        </View>
        <View style={styles.infoRow}>
          <Skeleton width={36} height={36} radius={12} />
          <Skeleton width={60} height={14} />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Skeleton width={130} height={14} />
          </View>
        </View>
      </View>

      {/* Check in/out status */}
      <View style={styles.infoCard}>
        <View style={styles.statusRow}>
          <View style={styles.statusItem}>
            <Skeleton width={44} height={44} radius={14} />
            <Skeleton width={55} height={12} />
            <Skeleton width={70} height={18} radius={6} />
          </View>
          <View style={styles.statusDivider} />
          <View style={styles.statusItem}>
            <Skeleton width={44} height={44} radius={14} />
            <Skeleton width={60} height={12} />
            <Skeleton width={70} height={18} radius={6} />
          </View>
        </View>
        <View style={styles.elapsedRow}>
          <Skeleton width={130} height={28} radius={14} />
        </View>
      </View>

      {/* Clock button */}
      <Skeleton width="100%" height={60} radius={30} style={{ marginTop: spacing.sm }} />
    </ScrollView>
  );
}

function SkeletonLogTab() {
  const styles = useStyles();
  const DAY_COUNT = 7;
  return (
    <View>
      <View style={styles.calendarCard}>
        {/* Day headers */}
        <View style={styles.calendarRow}>
          {DAY_LABELS.map((d) => (
            <View key={d} style={styles.calendarCell}>
              <Skeleton width={24} height={12} style={{ marginBottom: 6 }} />
            </View>
          ))}
        </View>

        {/* Calendar grid — 5 rows */}
        {[1, 2, 3, 4, 5].map((row) => (
          <View key={row} style={styles.calendarRow}>
            {[1, 2, 3, 4, 5, 6, 7].map((cell) => (
              <View key={cell} style={styles.calendarCell}>
                <Skeleton width={36} height={42} radius={14} />
              </View>
            ))}
          </View>
        ))}
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} width={72} height={24} radius={12} />
        ))}
      </View>
    </View>
  );
}

function SkeletonReportTab() {
  const styles = useStyles();
  return (
    <View>
      {/* Summary cards */}
      <View style={styles.summaryGrid}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <View key={i} style={styles.summaryCard}>
            <Skeleton width={44} height={44} radius={14} />
            <Skeleton width={64} height={30} radius={8} />
            <Skeleton width={72} height={12} />
          </View>
        ))}
      </View>

      {/* Section title */}
      <Skeleton width={140} height={16} style={{ marginBottom: spacing.md }} />

      {/* Day rows */}
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <View key={i} style={styles.dayRow}>
          <View style={styles.dayRowLeft}>
            <Skeleton width={50} height={14} />
            <Skeleton width={35} height={10} style={{ marginTop: 4 }} />
          </View>
          <View style={styles.dayRowCenter}>
            <Skeleton width={55} height={12} />
            <Skeleton width={10} height={10} radius={5} />
            <Skeleton width={55} height={12} />
          </View>
          <View style={styles.dayRowRight}>
            <Skeleton width={52} height={22} radius={11} />
          </View>
        </View>
      ))}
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
    scrollContent: {
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.md,
      paddingBottom: spacing.xl * 2,
    },

    // Tabs (segmented pill)
    tabBar: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: radius.pill,
      padding: 5,
      marginHorizontal: spacing.md + 4,
      marginTop: spacing.xs,
      marginBottom: spacing.xs,
      ...cardShadow(colors),
    },
    tabItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: radius.pill,
    },
    tabItemActive: {
      backgroundColor: colors.primary,
    },
    tabLabel: {
      fontSize: fontSize.sm,
      color: colors.primary,
      fontWeight: '600',
    },
    tabLabelActive: {
      color: '#fff',
      fontWeight: '700',
    },

    // Shared card
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      marginBottom: 14,
      ...cardShadow(colors),
    },

    // Clock card
    clockCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingVertical: 28,
      paddingHorizontal: 20,
      alignItems: 'center',
      marginBottom: 14,
      ...cardShadow(colors),
    },
    clockTime: {
      fontSize: 40,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
    },
    clockDate: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
      marginTop: 6,
    },

    // Info card
    infoCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 18,
      marginBottom: 14,
      ...cardShadow(colors),
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 6,
    },
    infoIconTile: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    infoLabel: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
      flex: 1,
    },
    infoValue: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },

    // Status row
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    statusItem: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
    },
    statusIconTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 2,
    },
    statusLabel: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    statusTime: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    statusDivider: {
      width: StyleSheet.hairlineWidth,
      height: 72,
      backgroundColor: colors.border,
    },
    elapsedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      gap: 6,
      marginTop: spacing.md,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.primarySoft,
    },
    elapsedText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },

    // Clock button (big pill)
    clockBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      minHeight: 56,
      paddingVertical: 14,
      paddingHorizontal: 24,
      borderRadius: radius.pill,
      marginTop: spacing.sm,
      ...cardShadow(colors, 'raised'),
    },
    clockInBtn: {
      backgroundColor: colors.success,
    },
    clockOutBtn: {
      backgroundColor: colors.error,
    },
    clockBtnText: {
      fontSize: 17,
      fontWeight: '700',
      color: '#fff',
      letterSpacing: 0.2,
    },

    // Month nav
    monthNav: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    monthArrow: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      ...cardShadow(colors),
    },
    monthLabel: {
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },

    // Calendar
    calendarCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingHorizontal: 10,
      paddingVertical: 14,
      marginBottom: 14,
      ...cardShadow(colors),
    },
    calendarLoading: {
      paddingVertical: spacing.xl * 2,
      alignItems: 'center',
    },
    calendarRow: {
      flexDirection: 'row',
    },
    calendarCell: {
      width: '14.285%' as any,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 3,
    },
    calendarDayInner: {
      alignSelf: 'stretch',
      marginHorizontal: 2,
      height: 46,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    calendarCellSelected: {
      backgroundColor: colors.primary,
    },
    calendarCellToday: {
      borderColor: colors.primary,
    },
    dayHeader: {
      fontSize: fontSize.xs,
      fontWeight: '700',
      color: colors.textSecondary,
      paddingBottom: 6,
    },
    calendarDay: {
      fontSize: 15,
      color: colors.text,
      fontWeight: '600',
    },
    calendarDaySelected: {
      color: '#fff',
      fontWeight: '800',
    },
    calendarDayToday: {
      color: colors.primary,
      fontWeight: '800',
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      marginTop: 3,
    },

    // Legend (status badges)
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: 14,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    legendText: {
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'capitalize',
    },

    // Day detail
    dayDetailGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 10,
      marginTop: 4,
    },
    dayDetailItem: {
      width: '31.5%' as any,
      alignItems: 'center',
      gap: 4,
      paddingVertical: 12,
      paddingHorizontal: 4,
      borderRadius: radius.md,
      backgroundColor: colors.background,
    },
    dayDetailIconTile: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 2,
    },
    dayDetailLabel: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    dayDetailValue: {
      fontSize: fontSize.sm,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },

    // Section label
    sectionLabel: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
      marginBottom: 12,
    },

    // Summary grid (stat tiles)
    summaryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 14,
      marginBottom: spacing.lg,
    },
    summaryCard: {
      width: '48%' as any,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 18,
      alignItems: 'flex-start',
      gap: 6,
      ...cardShadow(colors),
    },
    summaryIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 6,
    },
    summaryValue: {
      fontSize: 30,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
    },
    summaryLabel: {
      fontSize: 13,
      color: colors.textSecondary,
    },

    // Section title
    sectionTitle: {
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
      marginBottom: 12,
    },

    // Empty state
    emptyState: {
      alignItems: 'center',
      paddingVertical: spacing.xl,
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      ...cardShadow(colors),
    },
    emptyText: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
    },

    // Day row (report)
    dayRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingVertical: 14,
      paddingHorizontal: 16,
      marginBottom: 12,
      ...cardShadow(colors),
    },
    dayRowLeft: {
      width: 72,
    },
    dayRowDate: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    dayRowShift: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    dayRowCenter: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    dayRowTime: {
      fontSize: 13,
      color: colors.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    dayRowRight: {
      alignItems: 'flex-end',
      width: 76,
    },
    dayRowHours: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
      overflow: 'hidden',
    },
    dayRowLate: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.warning,
      marginTop: 4,
    },
  }), [colors]);
}

export default function AttendanceScreen() {
  const route = useRoute<any>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useStyles();
  const [tab, setTab] = useState<Tab>('clock');

  // Reset to clock tab when navigated with initialTab param
  useFocusEffect(
    useCallback(() => {
      if (route.params?.initialTab) {
        setTab(route.params.initialTab);
      }
    }, [route.params?.initialTab])
  );

  return (
    <View style={styles.container}>
      <AppHeader title="Attendance" subtitle="Clock in, history and reports" />
      {/* Tab Bar */}
      <View style={styles.tabBar}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabItem, tab === t.key && styles.tabItemActive]}
            onPress={() => setTab(t.key)}
          >
            <Feather
              name={t.icon}
              size={18}
              color={tab === t.key ? '#fff' : colors.primary}
            />
            <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'clock' && <ClockTab userId={user?.id} />}
      {tab === 'log' && <LogTab userId={user?.id} />}
      {tab === 'report' && <ReportTab userId={user?.id} />}
    </View>
  );
}

// ─── Clock Tab ───

function ClockTab({ userId }: { userId?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const toast = useToast();
  const celebrate = useCelebration();
  const [attendance, setAttendance] = useState<SelfAttendance | null>(null);
  const [log, setLog] = useState<SelfAttendanceLog | null>(null);
  const [shiftExist, setShiftExist] = useState(false);
  const [loading, setLoading] = useState(true);
  const [clocking, setClocking] = useState(false);
  const [now, setNow] = useState(new Date());
  const [counter, setCounter] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const counterRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await getSelfAttendance();
      // Match Vue: if ds_id exists, shift is assigned
      if (res.attendance?.ds_id) {
        setAttendance(res.attendance);
        setLog(res.log);
        setShiftExist(true);

        // Match Vue: determine checked-in state
        if (res.attendance.max_checkout === '00:00:00' && res.attendance.min_checkin !== '00:00:00') {
          // Currently checked in — start counter
          setCounter(0);
          if (counterRef.current) clearInterval(counterRef.current);
          counterRef.current = setInterval(() => setCounter((c) => c + 1), 1000);
        } else {
          // Not checked in or already checked out
          setCounter(0);
          if (counterRef.current) clearInterval(counterRef.current);
        }
      } else {
        setShiftExist(false);
        setAttendance(null);
        setLog(null);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    timerRef.current = setInterval(() => setNow(new Date()), 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (counterRef.current) clearInterval(counterRef.current);
    };
  }, []);

  // Refresh on screen focus
  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  // Match Vue logic: max_checkout == '00:00:00' && min_checkin != '00:00:00' → checked in
  const checkedInTime = attendance?.min_checkin && attendance.min_checkin !== '00:00:00' ? attendance.min_checkin : '';
  const checkedOutTime = attendance?.max_checkout && attendance.max_checkout !== '00:00:00' ? attendance.max_checkout : '';
  const isClockedIn = !!checkedInTime && !checkedOutTime;

  const handleClockInOut = async () => {
    const action = isClockedIn ? 'checkout' : 'checkin';
    // Capture hours worked before the refresh replaces today's log
    const workedBefore = hmsToSeconds(elapsed);
    setClocking(true);
    let success = false;
    try {
      await clockInOut(action);
      success = true;
    } catch (err: any) {
      const msg = err?.response?.data?.data || err?.response?.data?.message || err?.message || 'Clock action failed';
      toast.error('Clock Failed', typeof msg === 'string' ? msg : JSON.stringify(msg));
    }
    // Wait briefly for DB to flush, then refresh state
    await new Promise((r) => setTimeout(r, 1500));
    await fetchData();
    if (success) {
      DeviceEventEmitter.emit('ATTENDANCE_UPDATED');
      celebrate(
        action === 'checkin'
          ? checkInReaction({ shiftStart: log?.start_time })
          : checkOutReaction({ workedSeconds: workedBefore, shiftEnd: log?.end_time })
      );
    }
    setClocking(false);
  };

  // Match Vue totalTime: log_time + (curnt_timestamp - max_checkin) + counter
  let elapsed = '';
  if (isClockedIn && log) {
    const logTime = parseInt(String(log.log_time)) || 0;
    const curntTs = parseInt(String(log.curnt_timestamp)) || 0;
    const maxCheckin = parseInt(String(log.max_checkin)) || 0;
    const totalSeconds = logTime + (curntTs - maxCheckin) + counter;
    if (totalSeconds > 0) {
      elapsed = formatSecondsHMS(totalSeconds);
    }
  }

  if (loading) {
    return <SkeletonClockTab />;
  }

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      {/* Current Time */}
      <View style={styles.clockCard}>
        <TickingTime
          text={now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          style={styles.clockTime}
        />
        <Text style={styles.clockDate}>
          {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </Text>
      </View>

      {/* Shift Info */}
      {attendance?.shift_title ? (
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoIconTile}>
              <Feather name="briefcase" size={16} color={colors.primary} />
            </View>
            <Text style={styles.infoLabel}>Shift</Text>
            <Text style={styles.infoValue}>{attendance.shift_title}</Text>
          </View>
          {log?.start_time && log?.end_time ? (
            <View style={styles.infoRow}>
              <View style={styles.infoIconTile}>
                <Feather name="clock" size={16} color={colors.primary} />
              </View>
              <Text style={styles.infoLabel}>Schedule</Text>
              <Text style={styles.infoValue}>
                {formatTime12h(log.start_time)} – {formatTime12h(log.end_time)}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Check-in/out status */}
      <View style={styles.infoCard}>
        <View style={styles.statusRow}>
          <View style={styles.statusItem}>
            <View style={[styles.statusIconTile, { backgroundColor: colors.success + '1A' }]}>
              <Feather name="log-in" size={20} color={colors.success} />
            </View>
            <Text style={styles.statusLabel}>Check In</Text>
            <Text style={styles.statusTime}>
              {checkedInTime ? formatTime12h(checkedInTime) : '--:--'}
            </Text>
          </View>
          <View style={styles.statusDivider} />
          <View style={styles.statusItem}>
            <View style={[styles.statusIconTile, { backgroundColor: colors.error + '1A' }]}>
              <Feather name="log-out" size={20} color={colors.error} />
            </View>
            <Text style={styles.statusLabel}>Check Out</Text>
            <Text style={styles.statusTime}>
              {checkedOutTime ? formatTime12h(checkedOutTime) : '--:--'}
            </Text>
          </View>
        </View>

        {elapsed ? (
          <View style={styles.elapsedRow}>
            <Feather name="activity" size={14} color={colors.primary} />
            <TickingTime text={`Working: ${elapsed}`} style={styles.elapsedText} />
          </View>
        ) : null}
      </View>

      {/* Clock Button */}
      <TouchableOpacity
        style={[styles.clockBtn, isClockedIn ? styles.clockOutBtn : styles.clockInBtn]}
        onPress={handleClockInOut}
        disabled={clocking}
        activeOpacity={0.8}
      >
        {clocking ? (
          <PunchLoader label={isClockedIn ? 'Checking out' : 'Checking in'} />
        ) : (
          <>
            <Feather
              name={isClockedIn ? 'log-out' : 'log-in'}
              size={24}
              color="#fff"
            />
            <Text style={styles.clockBtnText}>
              {isClockedIn ? 'Clock Out' : 'Clock In'}
            </Text>
          </>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

// ─── Log Tab (Calendar) ───

function LogTab({ userId }: { userId?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const STATUS_COLORS = useStatusColors();
  const [monthDate, setMonthDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [report, setReport] = useState<AttendanceReportDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const year = monthDate.getFullYear();
      const month = monthDate.getMonth();
      const start = `${year}-${pad(month + 1)}-01`;
      const lastDay = new Date(year, month + 1, 0).getDate();
      const end = `${year}-${pad(month + 1)}-${pad(lastDay)}`;
      const data = await getMyAttendanceReport(userId, start, end);
      setReport(Array.isArray(data) ? data : []);
    } catch {
      setReport([]);
    } finally {
      setLoading(false);
    }
  }, [userId, monthDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();

  const reportMap = new Map<string, AttendanceReportDay>();
  report.forEach((r) => {
    const key = r.date?.split(' ')[0]; // handle "2026-03-01 00:00:00"
    if (key) reportMap.set(key, r);
  });

  const prevMonth = () => setMonthDate(new Date(year, month - 1, 1));
  const nextMonth = () => setMonthDate(new Date(year, month + 1, 1));

  const selectedDay = selectedDate ? reportMap.get(selectedDate) : null;

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      {/* Month Nav */}
      <View style={styles.monthNav}>
        <TouchableOpacity onPress={prevMonth} style={styles.monthArrow}>
          <Feather name="chevron-left" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.monthLabel}>
          {monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>
        <TouchableOpacity onPress={nextMonth} style={styles.monthArrow}>
          <Feather name="chevron-right" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <SkeletonLogTab />
      ) : (
        <>
          <View style={styles.calendarCard}>
            {/* Day headers */}
            <View style={styles.calendarRow}>
              {DAY_LABELS.map((d) => (
                <View key={d} style={styles.calendarCell}>
                  <Text style={styles.dayHeader}>{d}</Text>
                </View>
              ))}
            </View>

            {/* Calendar grid */}
            {renderCalendarGrid(
              daysInMonth,
              firstDow,
              year,
              month,
              reportMap,
              selectedDate,
              setSelectedDate,
              styles,
              STATUS_COLORS
            )}
          </View>

          {/* Legend */}
          <View style={styles.legend}>
            {Object.entries(STATUS_COLORS).map(([key, color]) => (
              <View key={key} style={[styles.legendItem, { backgroundColor: color + '1A' }]}>
                <View style={[styles.legendDot, { backgroundColor: color }]} />
                <Text style={[styles.legendText, { color }]}>{key}</Text>
              </View>
            ))}
          </View>

          {/* Selected day details */}
          {selectedDay && (
            <View style={styles.infoCard}>
              <Text style={styles.sectionLabel}>
                {formatDateDisplay(selectedDate!)}
              </Text>
              <View style={styles.dayDetailGrid}>
                <DayDetailItem icon="log-in" label="Check In" value={formatSecToTime12h(Number(selectedDay.checkin))} />
                <DayDetailItem icon="log-out" label="Check Out" value={formatSecToTime12h(Number(selectedDay.checkout))} />
                <DayDetailItem icon="clock" label="Work Hours" value={formatSecToHours(Number(selectedDay.worktime))} />
                <DayDetailItem icon="alert-triangle" label="Late" value={selectedDay.late_time ? formatSecToHours(Number(selectedDay.late_time)) : '-'} />
                <DayDetailItem icon="trending-up" label="Overtime" value={Number(selectedDay.overtime) > 0 ? formatSecToHours(Number(selectedDay.overtime)) : '-'} />
                <DayDetailItem icon="briefcase" label="Shift" value={selectedDay.shift && selectedDay.shift !== '-' ? selectedDay.shift : '-'} />
              </View>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

function renderCalendarGrid(
  daysInMonth: number,
  firstDow: number,
  year: number,
  month: number,
  reportMap: Map<string, AttendanceReportDay>,
  selectedDate: string | null,
  setSelectedDate: (d: string | null) => void,
  styles: ReturnType<typeof useStyles>,
  STATUS_COLORS: Record<string, string>
) {
  const rows: React.ReactNode[] = [];
  let cells: React.ReactNode[] = [];

  // Empty cells before first day
  for (let i = 0; i < firstDow; i++) {
    cells.push(<View key={`empty-${i}`} style={styles.calendarCell} />);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`;
    const dayData = reportMap.get(dateStr);
    const status = dayData?.status?.toLowerCase() || '';
    const dotColor = STATUS_COLORS[status] || 'transparent';
    const isSelected = selectedDate === dateStr;
    const isToday = isSameDay(new Date(), new Date(year, month, day));

    cells.push(
      <TouchableOpacity
        key={dateStr}
        style={styles.calendarCell}
        onPress={() => setSelectedDate(isSelected ? null : dateStr)}
        activeOpacity={0.7}
      >
        <View
          style={[
            styles.calendarDayInner,
            isSelected && styles.calendarCellSelected,
            isToday && !isSelected && styles.calendarCellToday,
          ]}
        >
          <Text
            style={[
              styles.calendarDay,
              isSelected && styles.calendarDaySelected,
              isToday && !isSelected && styles.calendarDayToday,
            ]}
          >
            {day}
          </Text>
          {dotColor !== 'transparent' && (
            <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
          )}
        </View>
      </TouchableOpacity>
    );

    if ((firstDow + day) % 7 === 0 || day === daysInMonth) {
      // Pad remaining cells in last row
      if (day === daysInMonth) {
        const remaining = 7 - cells.length;
        for (let i = 0; i < remaining; i++) {
          cells.push(<View key={`pad-${i}`} style={styles.calendarCell} />);
        }
      }
      rows.push(
        <View key={`row-${day}`} style={styles.calendarRow}>
          {cells}
        </View>
      );
      cells = [];
    }
  }

  return rows;
}

// ─── Report Tab ───

function ReportTab({ userId }: { userId?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [monthDate, setMonthDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [report, setReport] = useState<AttendanceReportDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReport = useCallback(async () => {
    if (!userId) return;
    try {
      const year = monthDate.getFullYear();
      const month = monthDate.getMonth();
      const start = `${year}-${pad(month + 1)}-01`;
      const lastDay = new Date(year, month + 1, 0).getDate();
      const end = `${year}-${pad(month + 1)}-${pad(lastDay)}`;
      const data = await getMyAttendanceReport(userId, start, end);
      setReport(Array.isArray(data) ? data : []);
    } catch {
      setReport([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, monthDate]);

  useEffect(() => {
    setLoading(true);
    fetchReport();
  }, [fetchReport]);

  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const prevMonth = () => setMonthDate(new Date(year, month - 1, 1));
  const nextMonth = () => setMonthDate(new Date(year, month + 1, 1));

  // Compute summary
  const presentDays = report.filter((r) => r.status?.toLowerCase() === 'present').length;
  const absentDays = report.filter((r) => r.status?.toLowerCase() === 'absent').length;
  const lateDays = report.filter((r) => r.late_time && Number(r.late_time) > 0).length;
  const totalWorkSec = report.reduce((sum, r) => sum + (Number(r.worktime) || 0), 0);
  const totalOvertimeSec = report.reduce((sum, r) => sum + (Number(r.overtime) || 0), 0);
  const workingDays = report.filter((r) => {
    const s = r.status?.toLowerCase();
    return s === 'present' || s === 'absent' || s === 'late';
  }).length;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchReport(); }} />
      }
    >
      {/* Month Nav */}
      <View style={styles.monthNav}>
        <TouchableOpacity onPress={prevMonth} style={styles.monthArrow}>
          <Feather name="chevron-left" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.monthLabel}>
          {monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>
        <TouchableOpacity onPress={nextMonth} style={styles.monthArrow}>
          <Feather name="chevron-right" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <SkeletonReportTab />
      ) : (
        <>
          {/* Summary Cards */}
          <View style={styles.summaryGrid}>
            <SummaryCard icon="check-circle" label="Present" value={String(presentDays)} color={colors.success} />
            <SummaryCard icon="x-circle" label="Absent" value={String(absentDays)} color={colors.error} />
            <SummaryCard icon="alert-triangle" label="Late" value={String(lateDays)} color={colors.warning} />
            <SummaryCard icon="clock" label="Work Hours" value={formatSecToHours(totalWorkSec)} color={colors.primary} />
            <SummaryCard icon="trending-up" label="Overtime" value={formatSecToHours(totalOvertimeSec)} color={colors.info} />
            <SummaryCard icon="percent" label="Attendance" value={workingDays > 0 ? `${Math.round((presentDays / workingDays) * 100)}%` : '-'} color={colors.primaryDark} />
          </View>

          {/* Daily Breakdown */}
          <Text style={styles.sectionTitle}>Daily Breakdown</Text>
          {report.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="calendar" size={36} color={colors.textLight} />
              <Text style={styles.emptyText}>No attendance data for this month</Text>
            </View>
          ) : (
            report
              .filter((r) => r.status?.toLowerCase() === 'present')
              .map((r) => {
                const dateKey = r.date?.split(' ')[0] || r.date;
                return (
                  <View key={dateKey} style={styles.dayRow}>
                    <View style={styles.dayRowLeft}>
                      <Text style={styles.dayRowDate}>{formatDateShort(dateKey)}</Text>
                      <Text style={styles.dayRowShift}>{r.shift || ''}</Text>
                    </View>
                    <View style={styles.dayRowCenter}>
                      <Text style={styles.dayRowTime}>{formatSecToTime12h(Number(r.checkin))}</Text>
                      <Feather name="arrow-right" size={12} color={colors.textLight} />
                      <Text style={styles.dayRowTime}>{formatSecToTime12h(Number(r.checkout))}</Text>
                    </View>
                    <View style={styles.dayRowRight}>
                      <Text style={styles.dayRowHours}>{formatSecToHours(Number(r.worktime))}</Text>
                      {r.late_time && Number(r.late_time) > 0 ? (
                        <Text style={styles.dayRowLate}>Late {formatSecToHours(Number(r.late_time))}</Text>
                      ) : null}
                    </View>
                  </View>
                );
              })
          )}
        </>
      )}
    </ScrollView>
  );
}

// ─── Reusable Components ───

function SummaryCard({ icon, label, value, color }: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
  color: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryIcon, { backgroundColor: color + '1A' }]}>
        <Feather name={icon} size={20} color={color} />
      </View>
      <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function DayDetailItem({ icon, label, value }: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.dayDetailItem}>
      <View style={styles.dayDetailIconTile}>
        <Feather name={icon} size={15} color={colors.primary} />
      </View>
      <Text style={styles.dayDetailLabel}>{label}</Text>
      <Text style={styles.dayDetailValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

// ─── Helpers ───

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function formatSecondsHMS(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function formatTime12h(timeStr: string): string {
  if (!timeStr) return '--:--';
  const parts = timeStr.split(':');
  let h = parseInt(parts[0], 10);
  const m = parts[1] || '00';
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

function formatSecToTime12h(seconds: number): string {
  if (!seconds) return '--:--';
  const totalMin = Math.floor(seconds / 60);
  let h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${pad(m)} ${ampm}`;
}

function formatSecToHours(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0h';

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);

  if (h === 0 && m === 0) return '<1m';
  if (m === 0) return `${h}h`;

  return `${h}h ${m}m`;
}

function parseTodayTime(timeStr: string): Date | null {
  if (!timeStr) return null;
  const parts = timeStr.split(':');
  const d = new Date();
  d.setHours(parseInt(parts[0], 10), parseInt(parts[1] || '0', 10), parseInt(parts[2] || '0', 10), 0);
  return d;
}

function formatDateDisplay(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateShort(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
