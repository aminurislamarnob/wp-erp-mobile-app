import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRoute, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';
import { getPaymentRequest, PaymentRequest } from '../../api/endpoints';

type Tint = 'warning' | 'success' | 'error';

const STATUS_META: Record<string, { tint: Tint; label: string; icon: 'clock' | 'check-circle' | 'x-circle' }> = {
  pending:  { tint: 'warning', label: 'Pending', icon: 'clock' },
  approved: { tint: 'success', label: 'Approved', icon: 'check-circle' },
  rejected: { tint: 'error', label: 'Rejected', icon: 'x-circle' },
};

function formatDate(str: string | null): string {
  if (!str || str.startsWith('0000') || str.startsWith('0001') || str.startsWith('0002')) return '—';
  const d = new Date(str);
  if (isNaN(d.getTime()) || d.getFullYear() < 1900) return '—';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatDateTime(str: string | null): string {
  if (!str) return '—';
  return new Date(str).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function fileIcon(type: string): 'file-text' | 'image' | 'file' {
  if (type === 'pdf') return 'file-text';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(type)) return 'image';
  return 'file';
}

const H_PAD = spacing.md + 4;

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: H_PAD, paddingTop: spacing.sm, paddingBottom: spacing.xl * 2 },

    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      marginBottom: 14,
      ...cardShadow(colors),
    },

    // Summary card
    summaryTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    statusBadgeText: {
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
    summaryTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: 4,
    },
    amountValue: {
      fontSize: 34,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
    },
    amountLabel: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },

    // Info rows
    infoCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingHorizontal: 18,
      paddingVertical: 4,
      marginBottom: 14,
      ...cardShadow(colors),
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      gap: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    infoRowLast: {
      borderBottomWidth: 0,
    },
    infoTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    infoContent: { flex: 1 },
    infoLabel: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 2,
    },
    infoValue: {
      fontSize: 15,
      color: colors.text,
      fontWeight: '700',
      lineHeight: 21,
    },

    // Note card (rejection / approval)
    noteCard: {
      borderRadius: radius.lg,
      padding: 18,
      marginBottom: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
    noteTile: {
      width: 36,
      height: 36,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    noteText: {
      flex: 1,
      fontSize: fontSize.sm,
      lineHeight: 20,
      fontWeight: '600',
      color: colors.text,
    },

    // Section header
    sectionLabel: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
      marginTop: spacing.xs,
      marginBottom: spacing.sm + 4,
    },

    // Attachments
    attachCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingHorizontal: 18,
      paddingVertical: 4,
      ...cardShadow(colors),
    },
    attachRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      gap: 14,
    },
    attachRowLast: {
      borderBottomWidth: 0,
    },
    attachName: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    arrowBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },

    // Error state
    errorBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
    errorText: { color: colors.textSecondary, fontSize: fontSize.sm },

    // Skeleton
    skeletonCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      marginBottom: 14,
      gap: spacing.sm,
      ...cardShadow(colors),
    },
  }), [colors]);
}

function SkeletonDetail() {
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.content} scrollEnabled={false}>
      <View style={styles.skeletonCard}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm }}>
          <Skeleton width={44} height={44} radius={14} />
          <Skeleton width={72} height={22} radius={11} />
        </View>
        <Skeleton width="60%" height={14} radius={6} />
        <Skeleton width="50%" height={32} radius={8} />
      </View>
      <View style={styles.skeletonCard}>
        {[1, 2, 3, 4].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 }}>
            <Skeleton width={44} height={44} radius={14} />
            <View style={{ flex: 1, gap: 6 }}>
              <Skeleton width={80} height={11} radius={5} />
              <Skeleton width="70%" height={14} radius={5} />
            </View>
          </View>
        ))}
      </View>
      <View style={styles.skeletonCard}>
        {[1, 2].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 4 }}>
            <Skeleton width={44} height={44} radius={14} />
            <Skeleton width="55%" height={14} radius={5} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export default function PaymentRequestDetailScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const route = useRoute<any>();
  const { id, currency = '' } = route.params as { id: number; currency?: string };

  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      getPaymentRequest(id)
        .then(setRequest)
        .catch(() => setRequest(null))
        .finally(() => setLoading(false));
    }, [id])
  );

  const meta = request ? (STATUS_META[request.status] ?? STATUS_META.pending) : STATUS_META.pending;
  const tint = colors[meta.tint];

  return (
    <View style={styles.container}>
      <AppHeader showBack title="Payment Request" subtitle="Request details" />

      {loading ? (
        <SkeletonDetail />
      ) : !request ? (
        <View style={styles.errorBox}>
          <Feather name="alert-circle" size={40} color={colors.textLight} />
          <Text style={styles.errorText}>Could not load request</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>

          {/* Summary card */}
          <View style={styles.card}>
            <View style={styles.summaryTop}>
              <View style={styles.iconTile}>
                <Feather name="credit-card" size={20} color={colors.primary} />
              </View>
              <View style={[styles.statusBadge, { backgroundColor: tint + '1A' }]}>
                <Feather name={meta.icon} size={12} color={tint} />
                <Text style={[styles.statusBadgeText, { color: tint }]}>{meta.label}</Text>
              </View>
            </View>
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {request.title}
            </Text>
            <Text style={styles.amountValue}>
              {currency ? `${currency} ` : ''}{parseFloat(request.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </Text>
            <Text style={styles.amountLabel}>Requested amount</Text>
          </View>

          {/* HR note (rejection) */}
          {request.status === 'rejected' && request.hr_note && (
            <View style={[styles.noteCard, { backgroundColor: colors.error + '1A' }]}>
              <View style={[styles.noteTile, { backgroundColor: colors.error + '1A' }]}>
                <Feather name="alert-circle" size={18} color={colors.error} />
              </View>
              <Text style={styles.noteText}>{request.hr_note}</Text>
            </View>
          )}

          {/* Approval info */}
          {request.status === 'approved' && request.payment_type && (
            <View style={[styles.noteCard, { backgroundColor: colors.success + '1A' }]}>
              <View style={[styles.noteTile, { backgroundColor: colors.success + '1A' }]}>
                <Feather name="check-circle" size={18} color={colors.success} />
              </View>
              <Text style={styles.noteText}>
                Approved · Payment via {request.payment_type.replace('_', ' ')}
              </Text>
            </View>
          )}

          {/* Details */}
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoTile}>
                <Feather name="align-left" size={20} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Description</Text>
                <Text style={styles.infoValue}>{request.description}</Text>
              </View>
            </View>
            <View style={styles.infoRow}>
              <View style={styles.infoTile}>
                <Feather name="calendar" size={20} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Purchase date</Text>
                <Text style={styles.infoValue}>{formatDate(request.purchase_date)}</Text>
              </View>
            </View>
            <View style={styles.infoRow}>
              <View style={styles.infoTile}>
                <Feather name="clock" size={20} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Expected payment by</Text>
                <Text style={styles.infoValue}>{formatDate(request.expect_payment_by)}</Text>
              </View>
            </View>
            <View style={[styles.infoRow, styles.infoRowLast]}>
              <View style={styles.infoTile}>
                <Feather name="edit-3" size={20} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Submitted</Text>
                <Text style={styles.infoValue}>{formatDateTime(request.created_at)}</Text>
              </View>
            </View>
          </View>

          {/* Attachments */}
          {request.attachments?.length > 0 && (
            <>
              <Text style={styles.sectionLabel}>Attachments</Text>
              <View style={styles.attachCard}>
                {request.attachments.map((att, i) => (
                  <TouchableOpacity
                    key={att.id}
                    style={[styles.attachRow, i === request.attachments.length - 1 && styles.attachRowLast]}
                    onPress={() => Linking.openURL(att.url)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.infoTile}>
                      <Feather name={fileIcon(att.type)} size={20} color={colors.primary} />
                    </View>
                    <Text style={styles.attachName} numberOfLines={1}>{att.filename}</Text>
                    <View style={styles.arrowBtn}>
                      <Feather name="external-link" size={16} color={colors.primary} />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

        </ScrollView>
      )}
    </View>
  );
}
