import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Linking,
  Modal,
  Pressable,
  StatusBar,
} from 'react-native';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import AppHeader from '../../components/AppHeader';
import { Skeleton } from '../../components/Skeleton';
import PdfPreview from '../../components/PdfPreview';
import HtmlViewer from '../../components/HtmlViewer';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../components/Toast';
import { useActionSheet } from '../../components/ActionSheet';
import { spacing, fontSize } from '../../constants/theme';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { Paths, File } from 'expo-file-system';
import ViewShot from 'react-native-view-shot';
import {
  getNote,
  pinNote,
  unpinNote,
  archiveNote,
  unarchiveNote,
  deleteNote,
  restoreNote,
  permanentlyDeleteNote,
} from '../../api/notes';
import { Note } from '../../types';
import { formatNoteDateTime, stripHtml, buildNotePdfHtml } from './utils';

export default function NoteDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { colors } = useTheme();
  const toast = useToast();
  const sheet = useActionSheet();
  const styles = useStyles();
  const noteId: number = route.params?.noteId;

  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightboxUri, setLightboxUri] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{ uri: string; filename?: string } | null>(null);
  const shotRef = useRef<ViewShot | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await getNote(noteId);
      setNote(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load note');
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  async function togglePin() {
    if (!note) return;
    const next = !note.pinned;
    setNote({ ...note, pinned: next });
    try {
      if (next) await pinNote(note.id);
      else await unpinNote(note.id);
      toast.success(next ? 'Pinned' : 'Unpinned');
    } catch (err: any) {
      setNote({ ...note, pinned: !next });
      toast.error('Failed', err?.message || 'Could not update pin');
    }
  }

  async function toggleArchive() {
    if (!note) return;
    const next = !note.archived;
    try {
      if (next) await archiveNote(note.id);
      else await unarchiveNote(note.id);
      if (next) {
        navigation.navigate({
          name: 'NotesList',
          params: { pendingUndo: { noteId: note.id, kind: 'archive' } },
          merge: true,
        } as any);
      } else {
        toast.success('Unarchived');
        navigation.goBack();
      }
    } catch (err: any) {
      toast.error('Failed', err?.message || 'Could not update archive');
    }
  }

  function handleDelete() {
    if (!note) return;
    // Soft delete — confirmation is implicit via the Undo affordance shown
    // on the list screen after we navigate back.
    (async () => {
      try {
        await deleteNote(note.id);
        navigation.navigate({
          name: 'NotesList',
          params: { pendingUndo: { noteId: note.id, kind: 'delete' } },
          merge: true,
        } as any);
      } catch (err: any) {
        toast.error('Failed', err?.message || 'Could not delete note');
      }
    })();
  }

  async function handleRestore() {
    if (!note) return;
    try {
      await restoreNote(note.id);
      toast.success('Restored');
      navigation.goBack();
    } catch (err: any) {
      toast.error('Failed', err?.message || 'Could not restore');
    }
  }

  function handlePermanentDelete() {
    if (!note) return;
    sheet.confirm({
      title: 'Delete forever?',
      message:
        'This permanently removes the note and its attachments. This cannot be undone.',
      confirmLabel: 'Delete forever',
      tone: 'danger',
      icon: 'alert-triangle',
      onConfirm: async () => {
        try {
          await permanentlyDeleteNote(note.id);
          toast.success('Deleted forever');
          navigation.goBack();
        } catch (err: any) {
          toast.error('Failed', err?.message || 'Could not delete');
        }
      },
    });
  }

  async function shareAsText() {
    if (!note) return;
    try {
      if (!(await Sharing.isAvailableAsync())) {
        toast.error('Unavailable', 'Sharing is not supported on this device');
        return;
      }
      const text = `${note.title || 'Untitled'}\n\n${stripHtml(note.content || '')}`.trim();
      const file = new File(Paths.cache, `note-${note.id}-${Date.now()}.txt`);
      if (file.exists) file.delete();
      file.create();
      file.write(text, { encoding: 'utf8' });
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/plain',
        UTI: 'public.plain-text',
        dialogTitle: 'Share note',
      });
    } catch (err: any) {
      toast.error('Failed', err?.message || 'Could not share');
    }
  }

  async function shareAsPdf() {
    if (!note) return;
    try {
      if (!(await Sharing.isAvailableAsync())) {
        toast.error('Unavailable', 'Sharing is not supported on this device');
        return;
      }
      const html = await buildNotePdfHtml(note);
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      const niceName = `note-${note.id}-${Date.now()}.pdf`;
      const dest = new File(Paths.cache, niceName);
      try {
        const src = new File(uri);
        if (dest.exists) dest.delete();
        src.copy(dest);
      } catch {
        // Fall back to the original temp uri if copy fails.
      }
      await Sharing.shareAsync(dest.exists ? dest.uri : uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: 'Share note',
      });
    } catch (err: any) {
      toast.error('Failed', err?.message || 'Could not generate PDF');
    }
  }

  async function shareAsImage() {
    if (!note || !shotRef.current) return;
    try {
      if (!(await Sharing.isAvailableAsync())) {
        toast.error('Unavailable', 'Sharing is not supported on this device');
        return;
      }
      // Wait two animation frames so any pending layout (e.g. WebView height
      // measurement) is flushed before the screenshot is taken.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const capture = (shotRef.current as any).capture;
      if (typeof capture !== 'function') {
        throw new Error('Screenshot capture is not available');
      }
      const tmpUri: string = await capture();
      // Move/rename to a friendlier filename.
      const niceName = `note-${note.id}-${Date.now()}.png`;
      const dest = new File(Paths.cache, niceName);
      try {
        const src = new File(tmpUri);
        if (dest.exists) dest.delete();
        src.copy(dest);
      } catch {
        // Fall back to the original temp uri if copy fails.
      }
      await Sharing.shareAsync(dest.exists ? dest.uri : tmpUri, {
        mimeType: 'image/png',
        UTI: 'public.png',
        dialogTitle: 'Share note',
      });
    } catch (err: any) {
      toast.error('Failed', err?.message || 'Could not share image');
    }
  }

  async function shareAsHtml() {
    if (!note) return;
    try {
      if (!(await Sharing.isAvailableAsync())) {
        toast.error('Unavailable', 'Sharing is not supported on this device');
        return;
      }
      const safeTitle = (note.title || 'Untitled').replace(/[<>&"]/g, (c) =>
        c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : '&quot;'
      );
      const html =
        `<!DOCTYPE html><html><head><meta charset="utf-8" /><title>${safeTitle}</title>` +
        `<style>body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;` +
        `padding:16px;line-height:1.55;color:#111;}h1{margin-top:0;}</style></head>` +
        `<body><h1>${safeTitle}</h1>${note.content || ''}</body></html>`;
      const file = new File(Paths.cache, `note-${note.id}-${Date.now()}.html`);
      if (file.exists) file.delete();
      file.create();
      file.write(html, { encoding: 'utf8' });
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/html',
        UTI: 'public.html',
        dialogTitle: 'Share note',
      });
    } catch (err: any) {
      toast.error('Failed', err?.message || 'Could not share');
    }
  }

  async function shareAttachment(uri: string, mime?: string) {
    try {
      if (!(await Sharing.isAvailableAsync())) {
        toast.error('Unavailable', 'Sharing is not supported on this device');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: mime || 'application/octet-stream',
        dialogTitle: 'Share attachment',
      });
    } catch (err: any) {
      toast.error('Failed', err?.message || 'Could not share');
    }
  }

  function handleShare() {
    if (!note) return;
    const actions: any[] = [
      { label: 'Share as PDF',   icon: 'file-text', onPress: shareAsPdf },
      { label: 'Share as image', icon: 'image',     onPress: shareAsImage },
      { label: 'Share as text',  icon: 'type',      onPress: shareAsText },
      { label: 'Share as HTML',  icon: 'code',      onPress: shareAsHtml },
    ];
    if (note.attachments?.length) {
      actions.push({
        label: 'Share attachment…',
        icon: 'paperclip',
        onPress: () => {
          sheet.show({
            title: 'Share attachment',
            icon: 'paperclip',
            presentation: 'sheet',
            actions: note.attachments.map((a) => ({
              label: a.filename || `Attachment #${a.id}`,
              icon: isImage(a.mime_type) ? 'image' : isPdf(a.mime_type, a.filename) ? 'file-text' : 'paperclip',
              onPress: () => shareAttachment(a.url, a.mime_type),
            })),
          });
        },
      });
    }
    sheet.show({
      title: 'Share note',
      message: 'Pick a format to share with another app.',
      icon: 'share-2',
      presentation: 'sheet',
      actions,
    });
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Note" />
        <ScrollView contentContainerStyle={styles.content} scrollEnabled={false}>
          {/* Header card skeleton */}
          <View style={styles.headerCard}>
            <Skeleton width="80%" height={22} radius={6} />
            <View style={[styles.metaRow, { marginTop: spacing.sm }]}>
              <Skeleton width={90} height={11} radius={5} />
              <Skeleton width={60} height={11} radius={5} style={{ marginLeft: spacing.md }} />
            </View>
            <View style={[styles.labelsRow, { marginTop: spacing.md }]}>
              <Skeleton width={70} height={20} radius={10} />
              <Skeleton width={90} height={20} radius={10} />
            </View>
          </View>

          {/* Body card skeleton */}
          <View style={styles.bodyCard}>
            <Skeleton width="100%" height={14} radius={5} />
            <Skeleton width="95%" height={14} radius={5} style={{ marginTop: 8 }} />
            <Skeleton width="90%" height={14} radius={5} style={{ marginTop: 8 }} />
            <Skeleton width="60%" height={14} radius={5} style={{ marginTop: 8 }} />
          </View>
        </ScrollView>
      </View>
    );
  }

  if (error || !note) {
    return (
      <View style={styles.container}>
        <AppHeader showBack title="Note" />
        <View style={styles.center}>
          <Feather name="alert-circle" size={48} color={colors.textLight} />
          <Text style={styles.errorText}>{error || 'Could not load note'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={load}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isImage = (mime?: string) => !!mime && mime.startsWith('image/');
  const isPdf = (mime?: string, name?: string) =>
    (mime?.includes('pdf') ?? false) || /\.pdf(\?|$)/i.test(name || '');

  const isTrashed = !!note.deleted_at;
  const headerActions: Array<{
    key: string;
    icon: keyof typeof Feather.glyphMap;
    onPress: () => void;
    accessibilityLabel: string;
    active?: boolean;
    danger?: boolean;
  }> = isTrashed
    ? [
        {
          key: 'restore',
          icon: 'rotate-ccw',
          accessibilityLabel: 'Restore',
          onPress: handleRestore,
        },
        {
          key: 'delete-forever',
          icon: 'trash-2',
          accessibilityLabel: 'Delete forever',
          danger: true,
          onPress: handlePermanentDelete,
        },
      ]
    : [
        {
          key: 'share',
          icon: 'share-2',
          accessibilityLabel: 'Share',
          onPress: handleShare,
        },
        {
          key: 'edit',
          icon: 'edit-3',
          accessibilityLabel: 'Edit',
          onPress: () => navigation.navigate('NoteEditor', { noteId: note.id }),
        },
        {
          key: 'pin',
          icon: 'bookmark',
          accessibilityLabel: note.pinned ? 'Unpin' : 'Pin',
          active: note.pinned,
          onPress: togglePin,
        },
        {
          key: 'archive',
          icon: 'archive',
          accessibilityLabel: note.archived ? 'Unarchive' : 'Archive',
          active: note.archived,
          onPress: toggleArchive,
        },
        {
          key: 'delete',
          icon: 'trash-2',
          accessibilityLabel: 'Delete',
          danger: true,
          onPress: handleDelete,
        },
      ];

  return (
    <View style={styles.container}>
      <AppHeader
        showBack
        title="Note"
        rightSlot={
          <View style={styles.headerActions}>
            {headerActions.map((a) => (
              <TouchableOpacity
                key={a.key}
                style={[styles.headerActionBtn, a.active && styles.headerActionBtnActive]}
                onPress={a.onPress}
                accessibilityLabel={a.accessibilityLabel}
                activeOpacity={0.7}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              >
                <Feather
                  name={a.icon}
                  size={18}
                  color={a.danger ? '#FCA5A5' : '#fff'}
                />
              </TouchableOpacity>
            ))}
          </View>
        }
      />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {/* Title + labels + meta — wrapped in ViewShot so we can capture the
            full rendered card (title, meta, content, labels, attachments) and
            share it as a PNG. */}
        <ViewShot
          ref={shotRef}
          options={{ format: 'png', quality: 0.95 }}
          style={[styles.headerCard, { backgroundColor: colors.surface }]}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title}>
              {note.title || 'Untitled'}
            </Text>
            {note.labels?.length ? (
              <View style={styles.titleLabels}>
                {note.labels.slice(0, 2).map((l) => (
                  <View
                    key={l.id}
                    style={[styles.labelChip, { backgroundColor: l.color + '22' }]}
                  >
                    <View style={[styles.labelDot, { backgroundColor: l.color }]} />
                    <Text
                      style={[styles.labelChipText, { color: l.color }]}
                      numberOfLines={1}
                    >
                      {l.name}
                    </Text>
                  </View>
                ))}
                {note.labels.length > 2 ? (
                  <View style={styles.labelOverflow}>
                    <Text style={styles.labelOverflowText}>+{note.labels.length - 2}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.metaRow}>
            <Feather name="calendar" size={13} color={colors.textSecondary} />
            <Text style={styles.metaText}>{formatNoteDateTime(note.updated_at || note.created_at)}</Text>
            {note.pinned && (
              <>
                <Feather name="bookmark" size={13} color={colors.warning} style={{ marginLeft: spacing.md }} />
                <Text style={[styles.metaText, { color: colors.warning }]}>Pinned</Text>
              </>
            )}
            {note.archived && (
              <>
                <Feather name="archive" size={13} color={colors.textLight} style={{ marginLeft: spacing.md }} />
                <Text style={styles.metaText}>Archived</Text>
              </>
            )}
          </View>

          {note.content ? (
            <View style={styles.bodyHtmlWrap}>
              <HtmlViewer html={note.content} fontSize={fontSize.sm} />
            </View>
          ) : null}

          {note.attachments?.length ? (
            <View style={styles.attachSection}>
              <Text style={styles.sectionLabel}>Attachments</Text>
              <View style={styles.attachGrid}>
                {note.attachments.map((a) => (
                  isImage(a.mime_type) && a.url ? (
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
                        if (!a.url) return;
                        if (isPdf(a.mime_type, a.filename)) {
                          setPdfPreview({ uri: a.url, filename: a.filename });
                        } else {
                          Linking.openURL(a.url);
                        }
                      }}
                    >
                      <Feather
                        name={isPdf(a.mime_type, a.filename) ? 'file-text' : 'paperclip'}
                        size={18}
                        color={colors.primary}
                      />
                      <Text style={styles.fileName} numberOfLines={1}>
                        {a.filename || `Attachment #${a.id}`}
                      </Text>
                      <Feather
                        name={isPdf(a.mime_type, a.filename) ? 'eye' : 'external-link'}
                        size={14}
                        color={colors.textLight}
                      />
                    </TouchableOpacity>
                  )
                ))}
              </View>
            </View>
          ) : null}
        </ViewShot>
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
            <Image
              source={{ uri: lightboxUri }}
              style={styles.lightboxImage}
              resizeMode="contain"
            />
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
    retryBtn: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: 20,
      backgroundColor: colors.primary,
    },
    retryBtnText: { color: '#fff', fontWeight: '600' },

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
    titleLabels: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      flexShrink: 0,
      maxWidth: '50%',
    },
    labelOverflow: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: colors.border,
    },
    labelOverflowText: {
      fontSize: fontSize.xs,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: spacing.sm,
    },
    metaText: { fontSize: fontSize.xs, color: colors.textSecondary },
    labelsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    labelChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      gap: 6,
    },
    labelChipText: { fontSize: fontSize.xs, fontWeight: '600' },
    labelDot: { width: 8, height: 8, borderRadius: 4 },

    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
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
    headerActionBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerActionBtnActive: {
      backgroundColor: 'rgba(255,255,255,0.18)',
    },

    bodyCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: spacing.lg,
      marginBottom: spacing.md,
    },
    bodyText: {
      fontSize: fontSize.sm,
      color: colors.text,
      lineHeight: 22,
    },
    bodyTextInHeader: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    bodyHtmlWrap: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },

    attachSection: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    sectionLabel: {
      fontSize: fontSize.sm,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: spacing.sm,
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
  }), [colors]);
}
