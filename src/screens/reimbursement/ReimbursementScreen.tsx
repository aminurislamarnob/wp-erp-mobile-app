import React, { useState, useCallback } from 'react';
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
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';
import { useToast } from '../../components/Toast';
import { getPaymentRequests, PaymentRequest } from '../../api/endpoints';

function formatAmount(amount: string, currency: string): string {
  const num = parseFloat(amount).toLocaleString('en-US', { minimumFractionDigits: 2 });
  return currency ? `${currency} ${num}` : num;
}

type Tint = 'warning' | 'success' | 'error';

const STATUS_META: Record<string, { tint: Tint; label: string; icon: 'clock' | 'check-circle' | 'x-circle' }> = {
  pending:  { tint: 'warning', label: 'Pending', icon: 'clock' },
  approved: { tint: 'success', label: 'Approved', icon: 'check-circle' },
  rejected: { tint: 'error', label: 'Rejected', icon: 'x-circle' },
};

function formatDate(str: string | null): string {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}


const H_PAD = spacing.md + 4;

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: H_PAD, paddingTop: spacing.sm, paddingBottom: 120 },

    sectionTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    sectionSub: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
      marginBottom: spacing.md,
    },

    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 18,
      marginBottom: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      ...cardShadow(colors),
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    cardBody: { flex: 1 },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: 2,
    },
    cardTitle: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    statusText: {
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
    amount: {
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
      marginBottom: 4,
    },
    metaRow: {
      flexDirection: 'row',
      gap: 14,
    },
    metaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    metaText: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
    },
    arrowBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },

    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      alignItems: 'center',
      paddingVertical: spacing.xl * 2,
      paddingHorizontal: spacing.lg,
      gap: spacing.sm,
      ...cardShadow(colors),
    },
    emptyIcon: {
      width: 56,
      height: 56,
      borderRadius: 18,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: spacing.xs,
    },
    emptyTitle: {
      fontSize: fontSize.md,
      fontWeight: '800',
      color: colors.text,
    },
    emptyText: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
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

function SkeletonList() {
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.content} scrollEnabled={false}>
      <Skeleton width={140} height={18} radius={6} style={{ marginBottom: 6 }} />
      <Skeleton width={200} height={12} radius={6} style={{ marginBottom: spacing.md }} />
      {[1, 2, 3, 4].map((i) => (
        <View key={i} style={styles.card}>
          <Skeleton width={44} height={44} radius={14} />
          <View style={styles.cardBody}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
              <Skeleton width="55%" height={15} radius={6} />
              <Skeleton width={64} height={22} radius={11} />
            </View>
            <Skeleton width={90} height={18} radius={6} style={{ marginBottom: 8 }} />
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <Skeleton width={80} height={11} radius={6} />
              <Skeleton width={50} height={11} radius={6} />
            </View>
          </View>
          <Skeleton width={32} height={32} radius={16} />
        </View>
      ))}
    </ScrollView>
  );
}

export default function ReimbursementScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<any>();
  const toast = useToast();

  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [currency, setCurrency] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await getPaymentRequests();
      setCurrency(res.currency);
      setRequests(res.data);
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? e?.message ?? 'Could not load requests';
      toast.error('Failed to load', msg);
      setRequests([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={styles.container}>
      <AppHeader showBack title="Payment Request" subtitle="Your reimbursement requests" />

      {loading ? (
        <SkeletonList />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />
          }
        >
          {requests.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Feather name="inbox" size={26} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No payment requests yet</Text>
              <Text style={styles.emptyText}>Tap the + button to submit an expense.</Text>
            </View>
          ) : (
            <>
              <Text style={styles.sectionTitle}>My requests</Text>
              <Text style={styles.sectionSub}>
                {requests.length} request{requests.length !== 1 ? 's' : ''}
              </Text>
              {requests.map((req) => {
                const meta = STATUS_META[req.status] ?? STATUS_META.pending;
                const tint = colors[meta.tint];
                const fileCount = req.attachments?.length ?? 0;
                return (
                  <TouchableOpacity
                    key={req.id}
                    style={styles.card}
                    onPress={() => navigation.navigate('MorePaymentRequestDetail', { id: req.id, currency })}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.iconTile, { backgroundColor: tint + '1A' }]}>
                      <Feather name={meta.icon} size={20} color={tint} />
                    </View>
                    <View style={styles.cardBody}>
                      <View style={styles.cardHeader}>
                        <Text style={styles.cardTitle} numberOfLines={1}>{req.title}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: tint + '1A' }]}>
                          <Text style={[styles.statusText, { color: tint }]}>{meta.label}</Text>
                        </View>
                      </View>
                      <Text style={styles.amount}>{formatAmount(req.amount, currency)}</Text>
                      <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                          <Feather name="calendar" size={12} color={colors.textSecondary} />
                          <Text style={styles.metaText}>{formatDate(req.purchase_date)}</Text>
                        </View>
                        <View style={styles.metaItem}>
                          <Feather name="paperclip" size={12} color={colors.textSecondary} />
                          <Text style={styles.metaText}>{fileCount} file{fileCount !== 1 ? 's' : ''}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.arrowBtn}>
                      <Feather name="arrow-right" size={16} color={colors.primary} />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </>
          )}
        </ScrollView>
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('MorePaymentRequestNew')}
        activeOpacity={0.85}
      >
        <Feather name="plus" size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}
