import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useNavigation, useFocusEffect, useRoute } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../components/Toast';
import { useActionSheet } from '../../components/ActionSheet';
import { spacing, fontSize } from '../../constants/theme';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import {
  DocumentTextIcon,
  BookmarkIcon,
  ArchiveBoxIcon,
  TrashIcon,
  MagnifyingGlassIcon,
} from 'react-native-heroicons/outline';
import {
  listNotes,
  pinNote,
  unpinNote,
  archiveNote,
  unarchiveNote,
  deleteNote,
  restoreNote,
  permanentlyDeleteNote,
  listLabels,
} from '../../api/notes';
import { exportAll, importAll } from '../../services/notesBackup';
import { useAuth } from '../../contexts/AuthContext';
import { Note, Label, NoteListFilters } from '../../types';
import { snippet, formatNoteDate } from './utils';

type Segment = 'all' | 'pinned' | 'archived' | 'trash';

export default function NotesScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { colors } = useTheme();
  const toast = useToast();
  const styles = useStyles();
  const { user } = useAuth();
  const sheet = useActionSheet();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [segment, setSegment] = useState<Segment>('all');
  const [labels, setLabels] = useState<Label[]>([]);
  const [selectedLabelIds, setSelectedLabelIds] = useState<number[]>([]);
  const [dateFrom, setDateFrom] = useState<string | undefined>();
  const [dateTo, setDateTo] = useState<string | undefined>();

  const [notes, setNotes] = useState<Note[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Debounce search 300ms
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Read filters returned from NoteFilter screen
  useEffect(() => {
    const params = route.params;
    if (!params) return;
    if (params.appliedFilters) {
      const f = params.appliedFilters;
      setSelectedLabelIds(f.label_ids || []);
      setDateFrom(f.date_from);
      setDateTo(f.date_to);
      navigation.setParams({ appliedFilters: undefined });
    }
  }, [route.params]);

  const filters = useMemo<NoteListFilters>(() => {
    const base: NoteListFilters = {
      search: debouncedSearch || undefined,
      label_ids: selectedLabelIds.length ? selectedLabelIds : undefined,
      date_from: dateFrom,
      date_to: dateTo,
      per_page: 20,
    };
    if (segment === 'trash') {
      return { ...base, trashed: true };
    }
    return {
      ...base,
      pinned: segment === 'pinned' ? true : undefined,
      archived: segment === 'archived' ? true : false,
    };
  }, [debouncedSearch, selectedLabelIds, dateFrom, dateTo, segment]);

  const load = useCallback(async (pageNum = 1, append = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await listNotes({ ...filters, page: pageNum }, controller.signal);
      if (controller.signal.aborted) return;
      setNotes((prev) => (append ? [...prev, ...res.data] : res.data));
      setTotalPages(res.totalPages || 1);
      setPage(pageNum);
    } catch (err: any) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      // Graceful 404 (module disabled) → empty state
      if (err?.response?.status === 404) {
        setNotes([]);
        setTotalPages(1);
        return;
      }
      toast.error('Load Failed', err?.message || 'Failed to load notes');
    }
  }, [filters, toast]);

  // Reload when filters change
  useEffect(() => {
    setLoading(true);
    load(1, false).finally(() => setLoading(false));
    return () => abortRef.current?.abort();
  }, [load]);

  // Reload labels and notes on focus
  useFocusEffect(
    useCallback(() => {
      listLabels().then(setLabels).catch(() => {});
      // refresh list silently to pick up changes from detail/editor screens
      load(1, false);
    }, [load])
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([
      load(1, false),
      listLabels().then(setLabels).catch(() => {}),
    ]);
    setRefreshing(false);
  }

  async function onLoadMore() {
    if (loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    await load(page + 1, true);
    setLoadingMore(false);
  }

  // Surface a pending undo from another screen (e.g. NoteDetail after delete).
  useFocusEffect(
    useCallback(() => {
      const params = route.params;
      if (!params?.pendingUndo) return;
      const undo = params.pendingUndo as { noteId: number; kind: 'delete' | 'archive' };
      navigation.setParams({ pendingUndo: undefined });
      if (undo.kind === 'delete') {
        toast.snackbar({
          message: 'Moved to Trash',
          description: 'You can restore it within 30 days.',
          icon: 'trash-2',
          tone: 'danger',
          action: {
            label: 'Undo',
            onPress: () => {
              restoreNote(undo.noteId)
                .then(() => load(1, false))
                .catch(() => toast.error('Failed', 'Could not restore'));
            },
          },
        });
      } else {
        toast.snackbar({
          message: 'Note archived',
          icon: 'archive',
          tone: 'warning',
          action: {
            label: 'Undo',
            onPress: () => {
              unarchiveNote(undo.noteId)
                .then(() => load(1, false))
                .catch(() => toast.error('Failed', 'Could not unarchive'));
            },
          },
        });
      }
    }, [route.params, navigation, toast, load])
  );

  // Optimistic mutations
  async function handlePin(note: Note) {
    const next = !note.pinned;
    // If we're inside the Pinned segment and the user is unpinning, the note
    // should leave the view; otherwise just flip the flag in place.
    setNotes((prev) =>
      segment === 'pinned' && !next
        ? prev.filter((n) => n.id !== note.id)
        : prev.map((n) => (n.id === note.id ? { ...n, pinned: next } : n))
    );
    try {
      if (next) await pinNote(note.id);
      else await unpinNote(note.id);
    } catch (err: any) {
      // Revert: re-add (if filtered) or flip the flag back.
      if (segment === 'pinned' && !next) {
        setNotes((prev) => [note, ...prev]);
      } else {
        setNotes((prev) =>
          prev.map((n) => (n.id === note.id ? { ...n, pinned: !next } : n))
        );
      }
      toast.error('Failed', err?.message || 'Could not update pin');
    }
  }

  async function handleArchive(note: Note) {
    const next = !note.archived;
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    try {
      if (next) await archiveNote(note.id);
      else await unarchiveNote(note.id);
      if (next) {
        toast.snackbar({
          message: 'Note archived',
          icon: 'archive',
          tone: 'warning',
          action: {
            label: 'Undo',
            onPress: () => {
              unarchiveNote(note.id)
                .then(() => load(1, false))
                .catch(() => toast.error('Failed', 'Could not unarchive'));
            },
          },
        });
      }
    } catch (err: any) {
      setNotes((prev) => [note, ...prev]);
      toast.error('Failed', err?.message || 'Could not update archive');
    }
  }

  async function handleDelete(note: Note) {
    const prev = notes;
    setNotes((cur) => cur.filter((n) => n.id !== note.id));
    try {
      await deleteNote(note.id);
      toast.snackbar({
        message: 'Moved to Trash',
        description: 'You can restore it within 30 days.',
        icon: 'trash-2',
        tone: 'danger',
        action: {
          label: 'Undo',
          onPress: () => {
            restoreNote(note.id)
              .then(() => load(1, false))
              .catch(() => toast.error('Failed', 'Could not restore'));
          },
        },
      });
    } catch (err: any) {
      setNotes(prev);
      toast.error('Failed', err?.message || 'Could not delete note');
    }
  }

  async function handleRestore(note: Note) {
    const prev = notes;
    setNotes((cur) => cur.filter((n) => n.id !== note.id));
    try {
      await restoreNote(note.id);
      toast.snackbar({
        message: 'Note restored',
        icon: 'rotate-ccw',
        tone: 'success',
      });
    } catch (err: any) {
      setNotes(prev);
      toast.error('Failed', err?.message || 'Could not restore');
    }
  }

  async function handlePermanentDelete(note: Note) {
    sheet.confirm({
      title: 'Delete forever?',
      message:
        'This permanently removes the note and its attachments. This cannot be undone.',
      confirmLabel: 'Delete forever',
      tone: 'danger',
      icon: 'alert-triangle',
      onConfirm: async () => {
        const prev = notes;
        setNotes((cur) => cur.filter((n) => n.id !== note.id));
        try {
          await permanentlyDeleteNote(note.id);
          toast.snackbar({
            message: 'Deleted forever',
            icon: 'trash-2',
            tone: 'danger',
          });
        } catch (err: any) {
          setNotes(prev);
          toast.error('Failed', err?.message || 'Could not delete');
        }
      },
    });
  }

  function showRowActions(note: Note) {
    if (segment === 'trash') {
      sheet.show({
        title: note.title || 'Note',
        icon: 'trash-2',
        tone: 'warning',
        presentation: 'sheet',
        actions: [
          { label: 'Restore', icon: 'rotate-ccw', onPress: () => handleRestore(note) },
          {
            label: 'Delete forever',
            icon: 'trash-2',
            destructive: true,
            onPress: () => handlePermanentDelete(note),
          },
        ],
      });
      return;
    }
    sheet.show({
      title: note.title || 'Note',
      icon: 'edit-3',
      presentation: 'sheet',
      actions: [
        {
          label: 'Edit',
          icon: 'edit-3',
          onPress: () => navigation.navigate('NoteEditor', { noteId: note.id }),
        },
        {
          label: note.pinned ? 'Unpin' : 'Pin',
          icon: 'bookmark',
          onPress: () => handlePin(note),
        },
        {
          label: note.archived ? 'Unarchive' : 'Archive',
          icon: 'archive',
          onPress: () => handleArchive(note),
        },
        {
          label: 'Delete',
          icon: 'trash-2',
          destructive: true,
          onPress: () => handleDelete(note),
        },
      ],
    });
  }

  async function handleBackup() {
    if (!user?.id) {
      toast.error('Failed', 'Not signed in');
      return;
    }
    try {
      const fileUri = await exportAll(user.id);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/json',
          UTI: 'public.json',
          dialogTitle: 'Save notes backup',
        });
      } else {
        toast.info('Backup ready', fileUri);
      }
    } catch (err: any) {
      toast.error('Backup Failed', err?.message || 'Could not export');
    }
  }

  async function handleRestoreFromBackup() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const uri = result.assets[0].uri;
      sheet.show({
        title: 'Restore from backup?',
        message:
          'New notes and labels will be added. Existing items are kept and not duplicated.',
        icon: 'upload',
        tone: 'primary',
        presentation: 'sheet',
        actions: [
          {
            label: 'Restore',
            icon: 'upload',
            onPress: async () => {
              try {
                const summary = await importAll(uri);
                toast.success(
                  'Restored',
                  `${summary.importedNotes} notes, ${summary.importedLabels} labels imported` +
                    (summary.skippedNotes + summary.skippedLabels > 0
                      ? ` (${summary.skippedNotes + summary.skippedLabels} duplicates skipped)`
                      : '')
                );
                listLabels().then(setLabels).catch(() => {});
                load(1, false);
              } catch (err: any) {
                toast.error('Restore Failed', err?.message || 'Could not import');
              }
            },
          },
        ],
      });
    } catch (err: any) {
      toast.error('Restore Failed', err?.message || 'Could not pick file');
    }
  }

  function showOverflowMenu() {
    sheet.show({
      title: 'Notes',
      icon: 'more-horizontal',
      presentation: 'sheet',
      actions: [
        { label: 'Backup notes', icon: 'download', onPress: handleBackup },
        { label: 'Restore from backup', icon: 'upload', onPress: handleRestoreFromBackup },
      ],
    });
  }

  const activeFilterCount =
    (selectedLabelIds.length ? 1 : 0) + (dateFrom || dateTo ? 1 : 0);

  function renderItem({ item }: { item: Note }) {
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.75}
        onPress={() => navigation.navigate('NoteDetail', { noteId: item.id })}
        onLongPress={() => showRowActions(item)}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardTitleRow}>
            {item.pinned && (
              <Feather name="bookmark" size={14} color={colors.warning} style={{ marginRight: 6 }} />
            )}
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.title || 'Untitled'}
            </Text>
          </View>
          <Text style={styles.cardDate}>{formatNoteDate(item.updated_at || item.created_at)}</Text>
        </View>
        {item.content ? (
          <Text style={styles.cardSnippet} numberOfLines={2}>
            {snippet(item.content)}
          </Text>
        ) : null}
        {item.labels?.length ? (
          <View style={styles.cardLabels}>
            {item.labels.slice(0, 2).map((l) => (
              <View key={l.id} style={[styles.labelChip, { backgroundColor: l.color + '22' }]}>
                <View style={[styles.labelDot, { backgroundColor: l.color }]} />
                <Text style={[styles.labelChipText, { color: l.color }]} numberOfLines={1}>
                  {l.name}
                </Text>
              </View>
            ))}
            {item.labels.length > 2 && (
              <Text style={styles.labelOverflow}>+{item.labels.length - 2}</Text>
            )}
          </View>
        ) : null}
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        showBack
        title="My Notes"
        rightSlot={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <TouchableOpacity
              style={styles.headerIconBtn}
              onPress={() => navigation.navigate('LabelManager')}
              accessibilityLabel="Manage labels"
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="tag" size={18} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerIconBtn}
              onPress={showOverflowMenu}
              accessibilityLabel="More actions"
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="more-vertical" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        }
      />

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Feather name="search" size={16} color={colors.textLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search notes…"
            placeholderTextColor={colors.textLight}
            style={styles.searchInput}
            autoCorrect={false}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Feather name="x" size={16} color={colors.textLight} />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() =>
            navigation.navigate('NoteFilter', {
              labels,
              initial: { label_ids: selectedLabelIds, date_from: dateFrom, date_to: dateTo },
            })
          }
        >
          <Feather name="filter" size={16} color={colors.primary} />
          {activeFilterCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Segmented control */}
      <View style={styles.segmentRow}>
        {(['all', 'pinned', 'archived', 'trash'] as Segment[]).map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.segment, segment === s && styles.segmentActive]}
            onPress={() => setSegment(s)}
          >
            <Text style={[styles.segmentText, segment === s && styles.segmentTextActive]}>
              {s === 'all' ? 'All' : s === 'pinned' ? 'Pinned' : s === 'archived' ? 'Archived' : 'Trash'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {segment === 'trash' && (
        <View style={styles.trashHint}>
          <Feather name="info" size={12} color={colors.textLight} />
          <Text style={styles.trashHintText}>Items in Trash are deleted after 30 days</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.listContent}>
          {[1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.card}>
              <View style={styles.cardTop}>
                <Skeleton width="60%" height={16} radius={6} />
                <Skeleton width={56} height={11} radius={5} />
              </View>
              <Skeleton width="95%" height={12} radius={5} style={{ marginTop: 8 }} />
              <Skeleton width="80%" height={12} radius={5} style={{ marginTop: 4 }} />
              <View style={[styles.cardLabels, { marginTop: spacing.sm }]}>
                <Skeleton width={60} height={18} radius={9} />
                <Skeleton width={80} height={18} radius={9} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={notes}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={
            <View style={styles.empty}>
              {(() => {
                const heroSize = 56;
                const heroColor = colors.textLight;
                if (activeFilterCount || debouncedSearch) {
                  return <MagnifyingGlassIcon size={heroSize} color={heroColor} strokeWidth={1.4} />;
                }
                if (segment === 'trash') {
                  return <TrashIcon size={heroSize} color={heroColor} strokeWidth={1.4} />;
                }
                if (segment === 'archived') {
                  return <ArchiveBoxIcon size={heroSize} color={heroColor} strokeWidth={1.4} />;
                }
                if (segment === 'pinned') {
                  return <BookmarkIcon size={heroSize} color={heroColor} strokeWidth={1.4} />;
                }
                return <DocumentTextIcon size={heroSize} color={heroColor} strokeWidth={1.4} />;
              })()}
              <Text style={styles.emptyText}>
                {segment === 'trash' ? 'Trash is empty' :
                  segment === 'archived' ? 'No archived notes' :
                  segment === 'pinned' ? 'No pinned notes' :
                  activeFilterCount || debouncedSearch ? 'No notes match your filters' :
                  'No notes yet — tap + to create one'}
              </Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator color={colors.primary} style={{ paddingVertical: spacing.md }} />
            ) : null
          }
        />
      )}

      {/* Create FAB — hidden in Trash since you can't create new notes there */}
      {segment !== 'trash' && (
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => navigation.navigate('NoteEditor')}
          activeOpacity={0.85}
        >
          <Feather name="plus" size={24} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}

function useStyles() {
  const { colors } = useTheme();
  return React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

    headerIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(255,255,255,0.15)',
    },

    searchRow: {
      flexDirection: 'row',
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      gap: spacing.sm,
    },
    searchBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingHorizontal: spacing.md,
      gap: spacing.sm,
      height: 40,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.sm,
      padding: 0,
    },
    filterBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.primary + '15',
      justifyContent: 'center',
      alignItems: 'center',
    },
    filterBadge: {
      position: 'absolute',
      top: 4,
      right: 4,
      backgroundColor: colors.primary,
      borderRadius: 8,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 4,
      justifyContent: 'center',
      alignItems: 'center',
    },
    filterBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },

    segmentRow: {
      flexDirection: 'row',
      marginHorizontal: spacing.md,
      marginTop: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: 10,
      padding: 4,
    },
    segment: {
      flex: 1,
      paddingVertical: spacing.sm,
      borderRadius: 8,
      alignItems: 'center',
    },
    segmentActive: { backgroundColor: colors.primary },
    segmentText: {
      fontSize: fontSize.sm,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    segmentTextActive: { color: '#fff' },

    trashHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.md + 4,
      paddingTop: spacing.sm,
    },
    trashHintText: {
      fontSize: fontSize.xs,
      color: colors.textLight,
    },

    labelDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },

    listContent: {
      padding: spacing.md,
      paddingBottom: 100,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: spacing.md,
      marginBottom: spacing.sm + 2,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    cardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    cardTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      marginRight: spacing.sm,
    },
    cardTitle: {
      fontSize: fontSize.md,
      fontWeight: '700',
      color: colors.text,
      flex: 1,
    },
    cardDate: {
      fontSize: fontSize.xs,
      color: colors.textLight,
    },
    cardSnippet: {
      fontSize: fontSize.sm,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    cardLabels: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      marginTop: spacing.sm,
      gap: 6,
    },
    labelChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
      gap: 4,
      maxWidth: 140,
    },
    labelChipText: {
      fontSize: fontSize.xs,
      fontWeight: '600',
    },
    labelOverflow: {
      fontSize: fontSize.xs,
      color: colors.textLight,
      fontWeight: '600',
    },

    empty: {
      alignItems: 'center',
      paddingVertical: spacing.xl * 2,
      gap: spacing.md,
    },
    emptyText: {
      fontSize: fontSize.sm,
      color: colors.textLight,
      textAlign: 'center',
      paddingHorizontal: spacing.lg,
    },

    createBtn: {
      position: 'absolute',
      bottom: spacing.lg,
      right: spacing.lg,
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
    },
  }), [colors]);
}
