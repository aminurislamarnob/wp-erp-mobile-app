import { Paths, File, Directory } from 'expo-file-system';
import {
  backfillExternalIds,
  readAllForExport,
  importLabel,
  importNote,
  generateExternalId,
  persistAttachmentFile,
} from '../db/notesDb';
import {
  NotesBackupFile,
  NotesBackupNote,
  NotesBackupLabel,
} from '../types';

// File-naming and format
//
// Backups are a single self-contained JSON document with attachments
// base64-inlined. This keeps things Expo-Go compatible (no native zip module)
// at the cost of larger files for image/PDF-heavy libraries. The format is
// versioned via `manifest.schema_version`.

const SCHEMA_VERSION = 1;
const BACKUP_DIR = 'notes-backups';
const ATTACHMENTS_TMP_PREFIX = 'imported-';

function backupDir(): Directory {
  const d = new Directory(Paths.cache, BACKUP_DIR);
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

function timestampForFilename(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

/**
 * Build a backup file representing all of the current user's notes/labels/
 * attachments. Returns the resulting file URI (in the cache directory). The
 * caller is responsible for handing it to `Sharing.shareAsync` or similar.
 */
export async function exportAll(userId: number): Promise<string> {
  await backfillExternalIds();
  const { labels, notes } = await readAllForExport();

  const labelExtById = new Map<number, string>();
  const labelsOut: NotesBackupLabel[] = labels.map((l) => {
    const ext = l.external_id || generateExternalId();
    labelExtById.set(l.id, ext);
    return {
      external_id: ext,
      name: l.name,
      color: l.color,
      description: l.description ?? '',
      created_at: l.created_at,
      updated_at: l.updated_at,
    };
  });

  let attachmentCount = 0;
  const notesOut: NotesBackupNote[] = [];
  for (const n of notes) {
    const inlinedAttachments = [];
    for (const a of n.attachments) {
      attachmentCount += 1;
      let data = '';
      try {
        const f = new File(a.url);
        if (f.exists) data = await f.base64();
      } catch {
        // Best-effort — skip unreadable file but keep metadata.
      }
      inlinedAttachments.push({
        external_id: generateExternalId(),
        filename: a.filename ?? undefined,
        mime_type: a.mime_type ?? undefined,
        size: a.size ?? undefined,
        data,
      });
    }
    notesOut.push({
      external_id: n.external_id || generateExternalId(),
      title: n.title,
      content: n.content,
      pinned: !!n.pinned,
      archived: !!n.archived,
      deleted_at: n.deleted_at ?? null,
      created_at: n.created_at,
      updated_at: n.updated_at,
      label_external_ids: n.label_external_ids,
      attachments: inlinedAttachments,
    });
  }

  const payload: NotesBackupFile = {
    manifest: {
      schema_version: SCHEMA_VERSION,
      exported_at: new Date().toISOString(),
      user_id: userId,
      counts: {
        notes: notesOut.length,
        labels: labelsOut.length,
        attachments: attachmentCount,
      },
    },
    labels: labelsOut,
    notes: notesOut,
  };

  const filename = `notes-backup-${timestampForFilename()}.notesbak`;
  const file = new File(backupDir(), filename);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(payload), { encoding: 'utf8' });
  return file.uri;
}

export interface ImportSummary {
  importedNotes: number;
  skippedNotes: number;
  importedLabels: number;
  skippedLabels: number;
}

/**
 * Read a previously-exported backup file and merge its contents into the
 * currently-authenticated user's store. Items already present (by
 * `external_id`) are left untouched.
 */
export async function importAll(fileUri: string): Promise<ImportSummary> {
  const file = new File(fileUri);
  if (!file.exists) throw new Error('Backup file not found');
  const text = await file.text();
  const parsed = JSON.parse(text) as NotesBackupFile;
  if (!parsed?.manifest || parsed.manifest.schema_version !== SCHEMA_VERSION) {
    throw new Error(
      'Unsupported backup format. Expected schema_version=' + SCHEMA_VERSION
    );
  }

  let importedLabels = 0;
  let skippedLabels = 0;
  for (const l of parsed.labels) {
    const inserted = await importLabel({
      external_id: l.external_id,
      name: l.name,
      color: l.color,
      description: l.description,
      created_at: l.created_at,
      updated_at: l.updated_at,
    });
    if (inserted) importedLabels += 1;
    else skippedLabels += 1;
  }

  let importedNotes = 0;
  let skippedNotes = 0;
  for (const n of parsed.notes) {
    // Materialize attachments to disk and rewrite their URIs to the persisted
    // copy. Each attachment is decoded into a temporary cache file and then
    // copied via the existing `persistAttachmentFile` helper so the resulting
    // file lives alongside other note attachments.
    const persisted = [];
    for (const a of n.attachments) {
      try {
        const tmp = new File(
          backupDir(),
          `${ATTACHMENTS_TMP_PREFIX}${generateExternalId()}-${a.filename || 'file'}`
        );
        if (tmp.exists) tmp.delete();
        tmp.create();
        tmp.write(a.data || '', { encoding: 'base64' });
        const finalUri = persistAttachmentFile(tmp.uri, a.filename || 'file');
        try { tmp.delete(); } catch { /* best effort */ }
        persisted.push({
          url: finalUri,
          filename: a.filename,
          mime_type: a.mime_type,
          size: a.size,
        });
      } catch {
        // Skip a single failing attachment rather than aborting the whole import.
      }
    }

    const inserted = await importNote({
      external_id: n.external_id,
      title: n.title,
      content: n.content,
      pinned: !!n.pinned,
      archived: !!n.archived,
      deleted_at: n.deleted_at ?? null,
      created_at: n.created_at,
      updated_at: n.updated_at,
      label_external_ids: n.label_external_ids,
      attachments: persisted,
    });
    if (inserted) importedNotes += 1;
    else skippedNotes += 1;
  }

  return { importedNotes, skippedNotes, importedLabels, skippedLabels };
}
