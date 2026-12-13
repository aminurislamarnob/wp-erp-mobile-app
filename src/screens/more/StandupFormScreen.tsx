import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import AppHeader from '../../components/AppHeader';
import { useToast } from '../../components/Toast';
import { getStandupEmployees, saveStandup, StandupEmployee } from '../../api/endpoints';

type Status = 'present' | 'absent' | 'leave';

const STATUS_CYCLE: Status[] = ['present', 'absent', 'leave'];

const STATUS_META: Record<Status, { tint: 'success' | 'error' | 'primary'; label: string }> = {
  present: { tint: 'success', label: 'P' },
  absent:  { tint: 'error', label: 'A' },
  leave:   { tint: 'primary', label: 'L' },
};

function formatDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function displayDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });
}

function getInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

const H_PAD = spacing.md + 4;

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    content: { paddingHorizontal: H_PAD, paddingTop: spacing.sm, paddingBottom: 130 },

    // Date row
    dateCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      flexDirection: 'row',
      alignItems: 'center',
      padding: 18,
      marginBottom: 14,
      gap: 14,
      ...cardShadow(colors),
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    dateBody: { flex: 1 },
    dateLabel: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 2,
    },
    dateValue: {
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

    // Bulk actions (chips)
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
      marginBottom: spacing.sm + 4,
    },
    bulkRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: 14,
    },
    bulkBtn: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.pill,
    },
    bulkBtnText: {
      fontSize: 13,
      fontWeight: '700',
    },

    // Employee list
    listCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingHorizontal: 18,
      paddingVertical: 4,
      ...cardShadow(colors),
    },
    empRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      gap: spacing.sm + 4,
    },
    empRowLast: {
      borderBottomWidth: 0,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarText: {
      color: colors.primary,
      fontSize: fontSize.md,
      fontWeight: '800',
    },
    empName: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    statusChips: {
      flexDirection: 'row',
      gap: 6,
    },
    chip: {
      width: 32,
      height: 32,
      borderRadius: 16,
      justifyContent: 'center',
      alignItems: 'center',
    },
    chipText: {
      fontSize: fontSize.xs,
      fontWeight: '800',
    },

    // Empty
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
      textAlign: 'center',
    },

    // Footer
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
    saveBtn: {
      backgroundColor: colors.primary,
      borderRadius: radius.pill,
      minHeight: 54,
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'center',
      gap: spacing.sm,
      ...cardShadow(colors, 'raised'),
    },
    saveBtnText: {
      color: '#fff',
      fontSize: fontSize.md,
      fontWeight: '800',
    },
  }), [colors]);
}

export default function StandupFormScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<any>();
  const toast = useToast();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [selectedDate, setSelectedDate] = useState(today);
  const [showPicker, setShowPicker] = useState(false);
  const [employees, setEmployees] = useState<StandupEmployee[]>([]);
  const [statuses, setStatuses] = useState<Record<number, Status>>({});
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadEmployees = useCallback(async (date: Date) => {
    setLoadingEmployees(true);
    try {
      const list = await getStandupEmployees(formatDateStr(date));
      setEmployees(list);
      const initial: Record<number, Status> = {};
      list.forEach((emp) => {
        initial[emp.employee_id] = (emp.standup_status as Status) ?? 'present';
      });
      setStatuses(initial);
    } catch (e: any) {
      setEmployees([]);
      setStatuses({});
      const msg = e?.response?.data?.message ?? e?.message ?? 'Could not load employees.';
      toast.error('Failed to load employees', msg);
    } finally {
      setLoadingEmployees(false);
    }
  }, [toast]);

  useEffect(() => {
    loadEmployees(selectedDate);
  }, []);

  function onDateChange(_: DateTimePickerEvent, date?: Date) {
    setShowPicker(Platform.OS === 'ios');
    if (date) {
      date.setHours(0, 0, 0, 0);
      setSelectedDate(date);
      loadEmployees(date);
    }
  }

  function markAll(status: Status) {
    const next: Record<number, Status> = {};
    employees.forEach((emp) => { next[emp.employee_id] = status; });
    setStatuses(next);
  }

  async function handleSave() {
    if (employees.length === 0) return;
    setSaving(true);
    try {
      const records = employees.map((emp) => ({
        employee_id: emp.employee_id,
        status: statuses[emp.employee_id] ?? 'present',
      }));
      await saveStandup(formatDateStr(selectedDate), records);
      toast.success('Standup saved', `Records saved for ${displayDate(selectedDate)}`);
      navigation.goBack();
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? 'Could not save standup records.';
      toast.error('Save failed', msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader showBack title="Record Standup" subtitle="Mark attendance for your team" />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Date selector */}
        <TouchableOpacity style={styles.dateCard} onPress={() => setShowPicker(true)} activeOpacity={0.7}>
          <View style={styles.iconTile}>
            <Feather name="calendar" size={20} color={colors.primary} />
          </View>
          <View style={styles.dateBody}>
            <Text style={styles.dateLabel}>Date</Text>
            <Text style={styles.dateValue}>{displayDate(selectedDate)}</Text>
          </View>
          <View style={styles.arrowBtn}>
            <Feather name="chevron-down" size={16} color={colors.primary} />
          </View>
        </TouchableOpacity>

        {showPicker && (
          <DateTimePicker
            value={selectedDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={today}
            onChange={onDateChange}
          />
        )}

        {/* Bulk actions */}
        {employees.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Team</Text>
            <Text style={styles.sectionSub}>
              {employees.length} employee{employees.length !== 1 ? 's' : ''} · tap P, A or L per person
            </Text>
            <View style={styles.bulkRow}>
              {(STATUS_CYCLE as Status[]).map((s) => {
                const tint = colors[STATUS_META[s].tint];
                return (
                  <TouchableOpacity
                    key={s}
                    style={[styles.bulkBtn, { backgroundColor: tint + '1A' }]}
                    onPress={() => markAll(s)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.bulkBtnText, { color: tint }]}>
                      All {s.charAt(0).toUpperCase() + s.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Employee list */}
        <View style={styles.listCard}>
          {loadingEmployees ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.emptyText}>Loading employees…</Text>
            </View>
          ) : employees.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Feather name="users" size={26} color={colors.primary} />
              </View>
              <Text style={styles.emptyText}>No employees with a shift on this date</Text>
            </View>
          ) : (
            employees.map((emp, i) => {
              const status = statuses[emp.employee_id] ?? 'present';
              return (
                <View
                  key={emp.employee_id}
                  style={[styles.empRow, i === employees.length - 1 && styles.empRowLast]}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{getInitial(emp.name)}</Text>
                  </View>
                  <Text style={styles.empName} numberOfLines={1}>{emp.name}</Text>
                  <View style={styles.statusChips}>
                    {(STATUS_CYCLE as Status[]).map((s) => {
                      const active = status === s;
                      const tint = colors[STATUS_META[s].tint];
                      return (
                        <TouchableOpacity
                          key={s}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? tint : colors.background,
                            },
                          ]}
                          onPress={() => setStatuses((prev) => ({ ...prev, [emp.employee_id]: s }))}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: active ? '#fff' : colors.textLight },
                            ]}
                          >
                            {STATUS_META[s].label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Save footer */}
      {employees.length > 0 && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Feather name="save" size={18} color="#fff" />
            )}
            <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save Standup'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
