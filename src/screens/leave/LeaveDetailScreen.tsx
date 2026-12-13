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
import { getLeaveRequestDetail, getPendingLeaveDetail, getRejectedLeaveDetail } from '../../api/endpoints';
import { LeaveRequest } from '../../types';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import { font } from '../../constants/fonts';
import AppHeader from '../../components/AppHeader';

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.sm,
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

    // Status hero
    statusBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      marginBottom: 14,
      ...cardShadow(colors),
    },
    statusIconTile: {
      width: 56,
      height: 56,
      borderRadius: 18,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: spacing.md,
    },
    statusCaption: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    statusLabel: {
      fontSize: fontSize.xl,
      fontWeight: '800',
      letterSpacing: -0.3,
      marginTop: 2,
    },

    // Card
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      marginBottom: 14,
      ...cardShadow(colors),
    },
    cardRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: spacing.sm + 4,
    },
    policyName: {
      flex: 1,
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },

    sectionLabel: {
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
      marginBottom: 14,
    },

    // Dates
    dateBlock: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    dateItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + 2,
    },
    dateIconTile: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    dateInfo: {
      flex: 1,
    },
    dateLabel: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
    },
    dateValue: {
      fontSize: fontSize.sm,
      fontWeight: '700',
      color: colors.text,
      marginTop: 2,
    },
    dateDivider: {
      width: StyleSheet.hairlineWidth,
      height: 40,
      backgroundColor: colors.border,
      marginHorizontal: spacing.sm + 4,
    },
    daysSummary: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      marginTop: spacing.md,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.pill,
    },
    daysText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
    },

    // Reason
    reasonText: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
      lineHeight: 22,
    },

    // Comments
    commentBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + 2,
      backgroundColor: colors.background,
      padding: 14,
      borderRadius: radius.md,
    },
    commentText: {
      fontSize: fontSize.sm,
      color: colors.text,
      flex: 1,
      lineHeight: 22,
    },

    // Timeline
    timelineStep: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      minHeight: 52,
    },
    timelineLeft: {
      alignItems: 'center',
      width: 36,
      marginRight: spacing.sm + 4,
    },
    timelineDot: {
      width: 32,
      height: 32,
      borderRadius: 16,
      justifyContent: 'center',
      alignItems: 'center',
    },
    timelineLine: {
      width: 2,
      flex: 1,
      marginVertical: 4,
      minHeight: 16,
      borderRadius: 1,
    },
    timelineLabel: {
      fontSize: fontSize.sm,
      color: colors.textLight,
      paddingTop: 6,
    },
  }), [colors]);
}

export default function LeaveDetailScreen() {
  const route = useRoute<any>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useStyles();
  const { requestId, source } = route.params;

  const STATUS_MAP: Record<number, { label: string; color: string; icon: keyof typeof Feather.glyphMap }> = {
    1: { label: 'Approved', color: colors.success, icon: 'check-circle' },
    2: { label: 'Pending', color: colors.warning, icon: 'clock' },
    3: { label: 'Rejected', color: colors.error, icon: 'x-circle' },
  };

  const [request, setRequest] = useState<LeaveRequest | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        let data: LeaveRequest | null = null;
        if (source === 'pending') {
          data = await getPendingLeaveDetail(user.id, requestId);
        } else if (source === 'rejected') {
          data = await getRejectedLeaveDetail(user.id, requestId);
        } else {
          data = await getLeaveRequestDetail(requestId, user.id);
        }
        setRequest(data);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, [requestId, source, user]);

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Leave Details" subtitle="Request summary" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!request) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Leave Details" subtitle="Request summary" />
        <View style={styles.center}>
          <Feather name="alert-circle" size={48} color={colors.textLight} />
          <Text style={styles.errorText}>Could not load request details</Text>
        </View>
      </View>
    );
  }

  const statusNum = Number(request.status);
  const status = STATUS_MAP[statusNum] || STATUS_MAP[2];
  const days = getDayCount(request.start_date, request.end_date);

  return (
    <View style={styles.container}>
    <AppHeader showBack title="Leave Details" subtitle="Request summary" />
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
      {/* Status Banner */}
      <View style={styles.statusBanner}>
        <View style={[styles.statusIconTile, { backgroundColor: status.color + '1A' }]}>
          <Feather name={status.icon} size={26} color={status.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.statusCaption}>Request status</Text>
          <Text style={[styles.statusLabel, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>

      {/* Policy */}
      <View style={styles.card}>
        <View style={styles.cardRow}>
          <View style={[styles.iconTile, { backgroundColor: (request.policy?.color || colors.primary) + '1A' }]}>
            <Feather name="calendar" size={20} color={request.policy?.color || colors.primary} />
          </View>
          <Text style={styles.policyName}>{request.policy?.name || 'Leave Request'}</Text>
        </View>
      </View>

      {/* Dates */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Duration</Text>
        <View style={styles.dateBlock}>
          <View style={styles.dateItem}>
            <View style={styles.dateIconTile}>
              <Feather name="log-in" size={18} color={colors.primary} />
            </View>
            <View style={styles.dateInfo}>
              <Text style={styles.dateLabel}>From</Text>
              <Text style={styles.dateValue}>{formatDate(request.start_date)}</Text>
            </View>
          </View>
          <View style={styles.dateDivider} />
          <View style={styles.dateItem}>
            <View style={styles.dateIconTile}>
              <Feather name="log-out" size={18} color={colors.primary} />
            </View>
            <View style={styles.dateInfo}>
              <Text style={styles.dateLabel}>To</Text>
              <Text style={styles.dateValue}>{formatDate(request.end_date)}</Text>
            </View>
          </View>
        </View>
        <View style={styles.daysSummary}>
          <Feather name="calendar" size={14} color={colors.primary} />
          <Text style={styles.daysText}>
            {days} day{days !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>

      {/* Reason */}
      {request.reason ? (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Reason</Text>
          <Text style={styles.reasonText}>{request.reason}</Text>
        </View>
      ) : null}

      {/* Admin Comments */}
      {request.comments ? (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Admin Comments</Text>
          <View style={styles.commentBox}>
            <Feather name="message-circle" size={14} color={colors.textSecondary} />
            <Text style={styles.commentText}>{request.comments}</Text>
          </View>
        </View>
      ) : null}

      {/* Intermediate Approver */}
      {request.required_approval ? (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Approval Required</Text>
          <View style={styles.commentBox}>
            <Feather name="user-check" size={14} color={colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.commentText}>{request.required_approval.approver_name}</Text>
              <Text style={[styles.commentText, {
                fontSize: fontSize.xs,
                color: request.required_approval.status === 'Approved'
                  ? colors.success
                  : request.required_approval.status === 'Rejected'
                  ? colors.error
                  : colors.warning,
                marginTop: 2,
              }]}>
                {request.required_approval.status}
              </Text>
            </View>
          </View>
        </View>
      ) : null}

      {/* Status Message */}
      {request.message ? (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Status Note</Text>
          <View style={styles.commentBox}>
            <Feather name="info" size={14} color={colors.textSecondary} />
            <Text style={styles.commentText}>{request.message}</Text>
          </View>
        </View>
      ) : null}

      {/* Status Timeline */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Status Timeline</Text>
        <TimelineStep
          icon="send"
          label="Submitted"
          active
          color={colors.primary}
          isLast={false}
        />
        <TimelineStep
          icon="clock"
          label="Pending Review"
          active={statusNum >= 1}
          color={colors.warning}
          isLast={statusNum === 2}
        />
        {statusNum === 1 && (
          <TimelineStep
            icon="check-circle"
            label="Approved"
            active
            color={colors.success}
            isLast
          />
        )}
        {statusNum === 3 && (
          <TimelineStep
            icon="x-circle"
            label="Rejected"
            active
            color={colors.error}
            isLast
          />
        )}
      </View>
    </ScrollView>
    </View>
  );
}

// ─── Timeline Step ───

function TimelineStep({
  icon,
  label,
  active,
  color,
  isLast,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  active: boolean;
  color: string;
  isLast: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.timelineStep}>
      <View style={styles.timelineLeft}>
        <View style={[styles.timelineDot, { backgroundColor: active ? color : colors.border }]}>
          <Feather name={icon} size={14} color={active ? '#fff' : colors.textLight} />
        </View>
        {!isLast && (
          <View style={[styles.timelineLine, { backgroundColor: active ? color + '40' : colors.border }]} />
        )}
      </View>
      <Text style={[styles.timelineLabel, active && { color: colors.text, ...font('600') }]}>
        {label}
      </Text>
    </View>
  );
}

// ─── Helpers ───

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getDayCount(start: string, end: string): number {
  const s = new Date(start + 'T00:00:00');
  const e = new Date(end + 'T00:00:00');
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
}
