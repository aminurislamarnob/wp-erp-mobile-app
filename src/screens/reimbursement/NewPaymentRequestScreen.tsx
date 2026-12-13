import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';
import { useToast } from '../../components/Toast';
import { uploadWPMedia, createPaymentRequest, getCurrency } from '../../api/endpoints';

interface LocalFile {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
}

function formatDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function displayDate(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function fileIcon(mime: string): 'file-text' | 'image' | 'file' {
  if (mime.includes('pdf')) return 'file-text';
  if (mime.startsWith('image')) return 'image';
  return 'file';
}

const H_PAD = spacing.md + 4;

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: H_PAD, paddingTop: spacing.sm, paddingBottom: 130 },

    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      marginBottom: 14,
      ...cardShadow(colors),
    },
    cardTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    cardSub: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },

    label: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginBottom: spacing.sm,
      marginTop: spacing.md,
    },
    input: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 52,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 4,
      fontSize: fontSize.md,
      color: colors.text,
    },
    textArea: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: 14,
      fontSize: fontSize.md,
      color: colors.text,
      minHeight: 110,
      textAlignVertical: 'top',
    },
    dateRow: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      gap: spacing.sm + 2,
    },
    dateText: {
      flex: 1,
      fontSize: fontSize.md,
      color: colors.text,
    },
    dateClear: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },

    // Attachments
    attachBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primarySoft,
      borderRadius: radius.pill,
      minHeight: 52,
      gap: spacing.sm,
    },
    attachBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.primary,
    },
    fileCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.sm + 2,
      marginTop: spacing.sm,
      gap: spacing.sm + 4,
    },
    fileTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    fileInfo: { flex: 1 },
    fileName: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 2,
    },
    fileSize: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
    },
    fileRemove: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.error + '1A',
      justifyContent: 'center',
      alignItems: 'center',
    },

    hint: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
      marginTop: spacing.sm,
      textAlign: 'center',
    },

    footer: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: H_PAD,
      paddingTop: spacing.sm + 4,
      paddingBottom: spacing.md + spacing.sm,
      backgroundColor: colors.background,
    },
    submitBtn: {
      backgroundColor: colors.primary,
      borderRadius: radius.pill,
      minHeight: 54,
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'center',
      gap: spacing.sm,
      ...cardShadow(colors, 'raised'),
    },
    submitBtnText: {
      color: '#fff',
      fontSize: fontSize.md,
      fontWeight: '800',
    },
  }), [colors]);
}

export default function NewPaymentRequestScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<any>();
  const toast = useToast();

  const [currency, setCurrency] = useState('');
  const [title, setTitle] = useState('');

  useEffect(() => { getCurrency().then(setCurrency).catch(() => {}); }, []);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [purchaseDate, setPurchaseDate] = useState<Date | null>(null);
  const [expectDate, setExpectDate] = useState<Date | null>(null);
  const [showPurchasePicker, setShowPurchasePicker] = useState(false);
  const [showExpectPicker, setShowExpectPicker] = useState(false);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function handlePickFiles() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const picked: LocalFile[] = result.assets.map((a) => ({
        uri: a.uri,
        name: a.name,
        mimeType: a.mimeType || 'application/octet-stream',
        size: a.size,
      }));
      setFiles((prev) => [...prev, ...picked]);
    } catch {
      toast.error('Error', 'Failed to pick file');
    }
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (!title.trim()) return toast.error('Validation', 'Title is required');
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) return toast.error('Validation', 'Enter a valid amount greater than 0');
    if (!description.trim()) return toast.error('Validation', 'Description is required');
    if (files.length === 0) return toast.error('Validation', 'At least one attachment is required');

    setSubmitting(true);
    try {
      // Upload all files first to get WP media IDs
      const attachmentIds: number[] = [];
      for (const file of files) {
        const id = await uploadWPMedia(file.uri, file.name, file.mimeType);
        attachmentIds.push(id);
      }

      await createPaymentRequest({
        title: title.trim(),
        amount: parsedAmount,
        description: description.trim(),
        ...(purchaseDate ? { purchase_date: formatDateStr(purchaseDate) } : {}),
        ...(expectDate ? { expect_payment_by: formatDateStr(expectDate) } : {}),
        attachment_ids: attachmentIds,
      });

      toast.success('Request submitted', 'Your payment request has been sent');
      navigation.goBack();
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? e?.message ?? 'Could not submit request';
      toast.error('Submission failed', msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader showBack title="New Payment Request" subtitle="Claim back a work expense" />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Expense details</Text>
          <Text style={styles.cardSub}>What did you pay for?</Text>

          <Text style={styles.label}>Title *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder={`e.g. Claude Code AI Subscription - ${new Date().toLocaleDateString('en-US', { month: 'long' })}`}
            placeholderTextColor={colors.textLight}
          />

          <Text style={styles.label}>Amount *{currency ? <Text style={{ color: colors.primary }}> ({currency})</Text> : null}</Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            placeholderTextColor={colors.textLight}
            keyboardType="decimal-pad"
          />

          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={styles.textArea}
            value={description}
            onChangeText={setDescription}
            placeholder="Describe the expense..."
            placeholderTextColor={colors.textLight}
            multiline
            numberOfLines={4}
          />

        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dates</Text>
          <Text style={styles.cardSub}>Both are optional</Text>

          <Text style={styles.label}>Purchase Date</Text>
          <TouchableOpacity style={styles.dateRow} onPress={() => setShowPurchasePicker(true)} activeOpacity={0.7}>
            <Feather name="calendar" size={18} color={colors.primary} />
            <Text style={[styles.dateText, !purchaseDate && { color: colors.textLight }]}>
              {purchaseDate ? displayDate(purchaseDate) : 'Select date (optional)'}
            </Text>
            {purchaseDate && (
              <TouchableOpacity style={styles.dateClear} onPress={() => setPurchaseDate(null)}>
                <Feather name="x" size={14} color={colors.primary} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
          {showPurchasePicker && (
            <DateTimePicker
              value={purchaseDate ?? new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              maximumDate={new Date()}
              onChange={(_: DateTimePickerEvent, d?: Date) => {
                setShowPurchasePicker(Platform.OS === 'ios');
                if (d) setPurchaseDate(d);
              }}
            />
          )}

          <Text style={styles.label}>Expected Payment By</Text>
          <TouchableOpacity style={styles.dateRow} onPress={() => setShowExpectPicker(true)} activeOpacity={0.7}>
            <Feather name="calendar" size={18} color={colors.primary} />
            <Text style={[styles.dateText, !expectDate && { color: colors.textLight }]}>
              {expectDate ? displayDate(expectDate) : 'Select date (optional)'}
            </Text>
            {expectDate && (
              <TouchableOpacity style={styles.dateClear} onPress={() => setExpectDate(null)}>
                <Feather name="x" size={14} color={colors.primary} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
          {showExpectPicker && (
            <DateTimePicker
              value={expectDate ?? new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_: DateTimePickerEvent, d?: Date) => {
                setShowExpectPicker(Platform.OS === 'ios');
                if (d) setExpectDate(d);
              }}
            />
          )}

        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Attachments *</Text>
          <Text style={[styles.cardSub, { marginBottom: spacing.sm }]}>Add at least one receipt or invoice</Text>

          {files.map((file, i) => (
            <View key={i} style={styles.fileCard}>
              <View style={styles.fileTile}>
                <Feather name={fileIcon(file.mimeType)} size={20} color={colors.primary} />
              </View>
              <View style={styles.fileInfo}>
                <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
                {file.size ? <Text style={styles.fileSize}>{formatFileSize(file.size)}</Text> : null}
              </View>
              <TouchableOpacity style={styles.fileRemove} onPress={() => removeFile(i)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Feather name="x" size={16} color={colors.error} />
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity style={[styles.attachBtn, { marginTop: spacing.sm + 4 }]} onPress={handlePickFiles} activeOpacity={0.7}>
            <Feather name="paperclip" size={18} color={colors.primary} />
            <Text style={styles.attachBtnText}>Add File</Text>
          </TouchableOpacity>
          <Text style={styles.hint}>PDF, JPG or PNG · Max 10 MB each</Text>
        </View>

      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Feather name="send" size={18} color="#fff" />
          )}
          <Text style={styles.submitBtnText}>{submitting ? 'Submitting…' : 'Submit Request'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
