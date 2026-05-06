import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Image,
  Modal,
  Pressable,
  StatusBar,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRoute, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing, fontSize } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';
import PdfPreview from '../../components/PdfPreview';
import { getPaymentRequest, PaymentRequest } from '../../api/endpoints';

const STATUS_META: Record<string, { bg: string; text: string; label: string }> = {
  pending:  { bg: '#FEF3C7', text: '#92400E', label: 'Pending' },
  approved: { bg: '#D1FAE5', text: '#065F46', label: 'Approved' },
  rejected: { bg: '#FEE2E2', text: '#991B1B', label: 'Rejected' },
};

function formatDate(str: string | null): string {
  if (!str || str.startsWith('0000') || str.startsWith('0001') || str.startsWith('0002')) return '—';
  const d = new Date(str);
  if (isNaN(d.getTime()) || d.getFullYear() < 1900) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(str: string | null): string {
  if (!str) return '—';
  const d = new Date(str);
  if (isNaN(d.getTime())) return '—';
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} · ${time}`;
}

function isImageType(type?: string, url?: string): boolean {
  if (type && ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(type.toLowerCase())) return true;
  if (url) return /\.(jpe?g|png|gif|webp)(\?|$)/i.test(url);
  return false;
}

function fileIcon(type: string): 'file-text' | 'image' | 'file' {
  if (type === 'pdf') return 'file-text';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(type)) return 'image';
  return 'file';
}

export default function PaymentRequestDetailScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const route = useRoute<any>();
  const { id, currency = '' } = route.params as { id: number; currency?: string };

  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxUri, setLightboxUri] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{ uri: string; filename?: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      getPaymentRequest(id)
        .then(setRequest)
        .catch(() => setRequest(null))
        .finally(() => setLoading(false));
    }, [id])
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Payment Request" />
        <ScrollView contentContainerStyle={styles.content} scrollEnabled={false}>
          <View style={styles.headerCard}>
            <View style={styles.titleRow}>
              <Skeleton width="65%" height={20} radius={6} />
              <Skeleton width={70} height={22} radius={11} />
            </View>
            <View style={[styles.metaRow, { marginTop: spacing.sm }]}>
              <Skeleton width={140} height={11} radius={5} />
            </View>
            <View style={{ marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
              <Skeleton width={70} height={11} radius={5} />
              <Skeleton width="100%" height={14} radius={5} style={{ marginTop: 8 }} />
              <Skeleton width="80%" height={14} radius={5} style={{ marginTop: 6 }} />
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (!request) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Payment Request" />
        <View style={styles.center}>
          <Feather name="alert-circle" size={48} color={colors.textLight} />
          <Text style={styles.errorText}>Could not load request</Text>
        </View>
      </View>
    );
  }

  const meta = STATUS_META[request.status] ?? STATUS_META.pending;
  const formattedAmount = `${currency ? `${currency} ` : ''}${parseFloat(request.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

  const infoRows: Array<{ icon: keyof typeof Feather.glyphMap; label: string; value: string }> = [
    { icon: 'dollar-sign', label: 'Amount', value: formattedAmount },
    { icon: 'calendar', label: 'Purchase Date', value: formatDate(request.purchase_date) },
    { icon: 'clock', label: 'Expected Payment By', value: formatDate(request.expect_payment_by) },
  ];
  if (request.payment_type) {
    infoRows.push({
      icon: 'credit-card',
      label: 'Payment Method',
      value: request.payment_type.replace(/_/g, ' '),
    });
  }

  return (
    <View style={styles.container}>
      <AppHeader showBack title="Payment Request" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <View style={styles.headerCard}>
          {/* Title + status chip */}
          <View style={styles.titleRow}>
            <Text style={styles.title}>{request.title}</Text>
            <View style={[styles.statusChip, { backgroundColor: meta.bg }]}>
              <Text style={[styles.statusChipText, { color: meta.text }]}>{meta.label}</Text>
            </View>
          </View>

          {/* Meta row */}
          <View style={styles.metaRow}>
            <Feather name="calendar" size={13} color={colors.textSecondary} />
            <Text style={styles.metaText}>Submitted {formatDateTime(request.created_at)}</Text>
          </View>

          {/* Inline status alert */}
          {request.status === 'rejected' && request.hr_note ? (
            <View style={[styles.alertBanner, { backgroundColor: '#FEE2E2' }]}>
              <Feather name="alert-circle" size={16} color="#991B1B" style={{ marginTop: 2 }} />
              <Text style={[styles.alertText, { color: '#991B1B' }]}>{request.hr_note}</Text>
            </View>
          ) : null}

          {/* Description */}
          {request.description ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Description</Text>
              <Text style={styles.bodyText}>{request.description}</Text>
            </View>
          ) : null}

          {/* Key info */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Details</Text>
            {infoRows.map((row, i) => (
              <View
                key={row.label}
                style={[styles.infoRow, i === infoRows.length - 1 && styles.infoRowLast]}
              >
                <Feather name={row.icon} size={14} color={colors.textSecondary} style={styles.infoIcon} />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>{row.label}</Text>
                  <Text style={[styles.infoValue, row.label === 'Amount' && styles.amountValue]}>
                    {row.value}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* Attachments */}
          {request.attachments?.length ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Attachments</Text>
              <View style={styles.attachGrid}>
                {request.attachments.map((a) => (
                  isImageType(a.type, a.url) ? (
                    <TouchableOpacity
                      key={a.id}
                      style={styles.attachImageWrap}
                      onPress={() => setLightboxUri(a.url)}
                      activeOpacity={0.85}
                    >
                      <Image source={{ uri: a.url }} style={styles.attachImage} />
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      key={a.id}
                      style={styles.fileRow}
                      onPress={() => {
                        if (a.type === 'pdf') {
                          setPdfPreview({ uri: a.url, filename: a.filename });
                        } else {
                          Linking.openURL(a.url);
                        }
                      }}
                    >
                      <Feather name={fileIcon(a.type)} size={18} color={colors.primary} />
                      <Text style={styles.fileName} numberOfLines={1}>{a.filename}</Text>
                      <Feather
                        name={a.type === 'pdf' ? 'eye' : 'external-link'}
                        size={14}
                        color={colors.textLight}
                      />
                    </TouchableOpacity>
                  )
                ))}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <Modal
        visible={!!lightboxUri}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxUri(null)}
        statusBarTranslucent
      >
        <StatusBar backgroundColor="rgba(0,0,0,0.95)" barStyle="light-content" />
        <Pressable style={styles.lightboxBackdrop} onPress={() => setLightboxUri(null)}>
          {lightboxUri ? (
            <Image source={{ uri: lightboxUri }} style={styles.lightboxImage} resizeMode="contain" />
          ) : null}
          <TouchableOpacity
            style={styles.lightboxClose}
            onPress={() => setLightboxUri(null)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={26} color="#fff" />
          </TouchableOpacity>
        </Pressable>
      </Modal>

      <PdfPreview
        uri={pdfPreview?.uri ?? null}
        filename={pdfPreview?.filename}
        onClose={() => setPdfPreview(null)}
      />
    </View>
  );
}

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
    errorText: { fontSize: fontSize.sm, color: colors.textLight },

    content: { padding: spacing.md, paddingBottom: spacing.xl * 2 },

    headerCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: spacing.lg,
      marginBottom: spacing.md,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    title: {
      flex: 1,
      fontSize: fontSize.lg,
      fontWeight: '700',
      color: colors.text,
    },
    statusChip: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      flexShrink: 0,
    },
    statusChipText: {
      fontSize: fontSize.xs,
      fontWeight: '700',
    },

    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: spacing.sm,
    },
    metaText: { fontSize: fontSize.xs, color: colors.textSecondary },

    alertBanner: {
      flexDirection: 'row',
      gap: spacing.sm,
      padding: spacing.sm + 2,
      borderRadius: 10,
      marginTop: spacing.md,
    },
    alertText: {
      flex: 1,
      fontSize: fontSize.sm,
      lineHeight: 20,
      fontWeight: '500',
    },

    section: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    sectionLabel: {
      fontSize: fontSize.xs,
      fontWeight: '700',
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: spacing.sm,
    },
    bodyText: {
      fontSize: fontSize.sm,
      color: colors.text,
      lineHeight: 22,
    },

    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    infoRowLast: { borderBottomWidth: 0 },
    infoIcon: { marginRight: spacing.sm, marginTop: 2 },
    infoContent: { flex: 1 },
    infoLabel: {
      fontSize: fontSize.xs,
      fontWeight: '600',
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginBottom: 3,
    },
    infoValue: {
      fontSize: fontSize.sm,
      color: colors.text,
      fontWeight: '500',
      lineHeight: 20,
    },
    amountValue: {
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.primary,
    },

    attachGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    attachImageWrap: {
      width: 100,
      height: 100,
      borderRadius: 10,
      overflow: 'hidden',
      backgroundColor: colors.background,
    },
    attachImage: { width: '100%', height: '100%' },
    fileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: 10,
      gap: spacing.sm,
    },
    fileName: {
      flex: 1,
      fontSize: fontSize.sm,
      color: colors.text,
    },

    lightboxBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.95)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    lightboxImage: {
      width: '100%',
      height: '100%',
    },
    lightboxClose: {
      position: 'absolute',
      top: spacing.lg + spacing.md,
      right: spacing.md,
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.15)',
      justifyContent: 'center',
      alignItems: 'center',
    },
  }), [colors]);
}
