import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';
import { useToast } from '../../components/Toast';
import { changePassword } from '../../api/endpoints';

export default function ChangePasswordScreen() {
  const { colors } = useTheme();
  const s = useStyles();
  const navigation = useNavigation<any>();
  const toast = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!currentPassword.trim()) return toast.error('Validation', 'Current password is required');
    if (!newPassword.trim()) return toast.error('Validation', 'New password is required');
    if (newPassword.length < 8) return toast.error('Validation', 'New password must be at least 8 characters');
    if (newPassword !== confirmPassword) return toast.error('Validation', 'Passwords do not match');
    if (newPassword === currentPassword) return toast.error('Validation', 'New password must differ from current password');

    setSubmitting(true);
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_new_password: confirmPassword,
      });
      toast.success('Success', 'Password updated successfully');
      navigation.goBack();
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? e?.message ?? 'Could not update password';
      toast.error('Failed', msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={s.container}>
      <AppHeader showBack title="Change Password" subtitle="Keep your account secure" />

      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.card}>

        <Text style={s.label}>Current Password</Text>
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Enter current password"
            placeholderTextColor={colors.textLight}
            secureTextEntry={!showCurrent}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={s.eyeBtn}
            onPress={() => setShowCurrent(v => !v)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name={showCurrent ? 'eye-off' : 'eye'} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <Text style={s.label}>New Password</Text>
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimum 8 characters"
            placeholderTextColor={colors.textLight}
            secureTextEntry={!showNew}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={s.eyeBtn}
            onPress={() => setShowNew(v => !v)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name={showNew ? 'eye-off' : 'eye'} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <Text style={s.label}>Confirm New Password</Text>
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter new password"
            placeholderTextColor={colors.textLight}
            secureTextEntry={!showConfirm}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={s.eyeBtn}
            onPress={() => setShowConfirm(v => !v)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name={showConfirm ? 'eye-off' : 'eye'} size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        </View>

        <TouchableOpacity
          style={[s.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
          activeOpacity={0.8}
        >
          {submitting
            ? <ActivityIndicator color="#fff" size="small" />
            : <Feather name="check" size={18} color="#fff" />
          }
          <Text style={s.submitBtnText}>{submitting ? 'Updating…' : 'Update Password'}</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: {
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xl * 3,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      paddingTop: 6,
      ...cardShadow(colors),
    },

    label: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginTop: spacing.md,
      marginBottom: spacing.sm,
    },
    inputRow: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 52,
      paddingHorizontal: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    input: {
      flex: 1,
      fontSize: fontSize.sm + 1,
      color: colors.text,
      paddingVertical: spacing.sm,
      paddingHorizontal: 0,
      includeFontPadding: false,
    },
    eyeBtn: {
      paddingLeft: spacing.sm,
    },

    submitBtn: {
      marginTop: spacing.lg,
      minHeight: 54,
      backgroundColor: colors.primary,
      borderRadius: radius.pill,
      paddingVertical: spacing.sm + 4,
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
