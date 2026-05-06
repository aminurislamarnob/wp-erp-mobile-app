import * as SQLite from 'expo-sqlite';
import { Paths, File, Directory } from 'expo-file-system';
import {
  Note,
  Label,
  NoteAttachment,
  NoteListFilters,
  PaginatedResponse,
} from '../types';

// Local-only Personal Notes store. SQLite-backed; attachments live as copies
// inside the app's document directory, referenced by `file://` URI.
//
// Per-device, per-employee scoping: every row carries `user_id`. Auth must
// call `setCurrentUserId()` after login (and `null` on logout).

const DB_NAME = 'notes.db';
const ATTACHMENTS_DIR_NAME = 'notes-attachments';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let currentUserId: number | null = null;

export function setCurrentUserId(id: number | null): void {
  currentUserId = id;
}

function requireUserId(): number {
  if (currentUserId == null) {
    throw new Error('Notes store: no authenticated user');
  }
  return currentUserId;
}

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync('PRAGMA journal_mode = WAL;');
      await db.execAsync('PRAGMA foreign_keys = ON;');
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS labels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, name)
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS note_labels (
      note_id INTEGER NOT NULL,
      label_id INTEGER NOT NULL,
      PRIMARY KEY (note_id, label_id),
      FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
      FOREIGN KEY (label_id) REFERENCES labels(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_id INTEGER NOT NULL,
      url TEXT NOT NULL,
      filename TEXT,
      mime_type TEXT,
      size INTEGER,
      FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notes_user ON notes(user_id);
    CREATE INDEX IF NOT EXISTS idx_notes_user_pinned ON notes(user_id, pinned);
    CREATE INDEX IF NOT EXISTS idx_notes_user_archived ON notes(user_id, archived);
    CREATE INDEX IF NOT EXISTS idx_note_labels_note ON note_labels(note_id);
    CREATE INDEX IF NOT EXISTS idx_attachments_note ON attachments(note_id);
  `);
}

// ─── attachments storage ───

function attachmentsDir(): Directory {
  const dir = new Directory(Paths.document, ATTACHMENTS_DIR_NAME);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function safeFilename(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._-]/g, '_').slice(-80);
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${cleaned || 'file'}`;
}

/**
 * Copy a picked file (cache uri) into the app's document directory and return
 * the persisted local URI. Safe to call repeatedly; each call produces a new
 * unique copy so deleting one note's attachment never breaks another.
 */
export function persistAttachmentFile(srcUri: string, originalName: string): string {
  const dir = attachmentsDir();
  const src = new File(srcUri);
  const dest = new File(dir, safeFilename(originalName));
  src.copy(dest);
  return dest.uri;
}

function tryDeleteAttachmentFile(uri: string): void {
  if (!uri.startsWith('file://')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // best-effort; ignore
  }
}

// ─── row mapping ───

interface LabelRow {
  id: number;
  user_id: number;
  name: string;
  color: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

interface NoteRow {
  id: number;
  user_id: number;
  title: string;
  content: string;
  pinned: number;
  archived: number;
  created_at: string;
  updated_at: string;
}

interface AttachmentRow {
  id: number;
  note_id: number;
  url: string;
  filename: string | null;
  mime_type: string | null;
  size: number | null;
}

function mapLabel(r: LabelRow): Label {
  return {
    id: r.id,
    name: r.name,
    color: r.color,
    description: r.description ?? '',
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function mapAttachment(r: AttachmentRow): NoteAttachment {
  return {
    id: r.id,
    url: r.url,
    filename: r.filename ?? undefined,
    mime_type: r.mime_type ?? undefined,
    size: r.size ?? undefined,
  };
}

async function hydrateNote(db: SQLite.SQLiteDatabase, row: NoteRow): Promise<Note> {
  const labels = await db.getAllAsync<LabelRow>(
    `SELECT l.* FROM labels l
       JOIN note_labels nl ON nl.label_id = l.id
      WHERE nl.note_id = ? ORDER BY l.name COLLATE NOCASE ASC`,
    row.id
  );
  const attachments = await db.getAllAsync<AttachmentRow>(
    `SELECT * FROM attachments WHERE note_id = ? ORDER BY id ASC`,
    row.id
  );
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    pinned: !!row.pinned,
    archived: !!row.archived,
    created_at: row.created_at,
    updated_at: row.updated_at,
    labels: labels.map(mapLabel),
    attachments: attachments.map(mapAttachment),
  };
}

// ─── notes API ───

export interface NoteAttachmentInput {
  /** Existing attachment id (kept). Omit for newly added attachments. */
  id?: number;
  url: string;
  filename?: string;
  mime_type?: string;
  size?: number;
}

export interface NoteWritePayload {
  title?: string;
  content?: string;
  label_ids?: number[];
  attachments?: NoteAttachmentInput[];
}

export async function listNotesLocal(
  filters: NoteListFilters = {}
): Promise<PaginatedResponse<Note>> {
  const userId = requireUserId();
  const db = await getDb();
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.max(1, filters.per_page ?? 20);

  const where: string[] = ['n.user_id = ?'];
  const params: any[] = [userId];

  if (filters.pinned != null) {
    where.push('n.pinned = ?');
    params.push(filters.pinned ? 1 : 0);
  }
  if (filters.archived != null) {
    where.push('n.archived = ?');
    params.push(filters.archived ? 1 : 0);
  }
  if (filters.search) {
    where.push('(n.title LIKE ? OR n.content LIKE ?)');
    const q = `%${filters.search}%`;
    params.push(q, q);
  }
  if (filters.date_from) {
    where.push('n.created_at >= ?');
    params.push(filters.date_from);
  }
  if (filters.date_to) {
    where.push('n.created_at <= ?');
    params.push(filters.date_to);
  }
  // AND semantics across labels
  if (filters.label_ids?.length) {
    const placeholders = filters.label_ids.map(() => '?').join(',');
    where.push(
      `n.id IN (
        SELECT note_id FROM note_labels
         WHERE label_id IN (${placeholders})
         GROUP BY note_id
        HAVING COUNT(DISTINCT label_id) = ?
      )`
    );
    params.push(...filters.label_ids, filters.label_ids.length);
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const totalRow = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM notes n ${whereSql}`,
    ...params
  );
  const total = totalRow?.c ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const rows = await db.getAllAsync<NoteRow>(
    `SELECT n.* FROM notes n ${whereSql}
      ORDER BY n.pinned DESC, n.updated_at DESC, n.id DESC
      LIMIT ? OFFSET ?`,
    ...params,
    perPage,
    (page - 1) * perPage
  );

  const data = await Promise.all(rows.map((r) => hydrateNote(db, r)));
  return { data, total, totalPages };
}

export async function getNoteLocal(id: number): Promise<Note> {
  const userId = requireUserId();
  const db = await getDb();
  const row = await db.getFirstAsync<NoteRow>(
    `SELECT * FROM notes WHERE id = ? AND user_id = ?`,
    id,
    userId
  );
  if (!row) throw new Error('Note not found');
  return hydrateNote(db, row);
}

async function syncLabels(
  db: SQLite.SQLiteDatabase,
  noteId: number,
  labelIds: number[] | undefined
): Promise<void> {
  if (labelIds === undefined) return;
  await db.runAsync('DELETE FROM note_labels WHERE note_id = ?', noteId);
  for (const lid of labelIds) {
    await db.runAsync(
      'INSERT OR IGNORE INTO note_labels (note_id, label_id) VALUES (?, ?)',
      noteId,
      lid
    );
  }
}

async function syncAttachments(
  db: SQLite.SQLiteDatabase,
  noteId: number,
  inputs: NoteAttachmentInput[] | undefined
): Promise<void> {
  if (inputs === undefined) return;
  const keepIds = new Set<number>();
  for (const a of inputs) if (a.id) keepIds.add(a.id);

  // Delete attachments removed by the user — also clean up their files.
  const existing = await db.getAllAsync<AttachmentRow>(
    'SELECT * FROM attachments WHERE note_id = ?',
    noteId
  );
  for (const row of existing) {
    if (!keepIds.has(row.id)) {
      tryDeleteAttachmentFile(row.url);
      await db.runAsync('DELETE FROM attachments WHERE id = ?', row.id);
    }
  }

  // Insert newly added attachments (no id).
  for (const a of inputs) {
    if (a.id) continue;
    await db.runAsync(
      `INSERT INTO attachments (note_id, url, filename, mime_type, size)
       VALUES (?, ?, ?, ?, ?)`,
      noteId,
      a.url,
      a.filename ?? null,
      a.mime_type ?? null,
      a.size ?? null
    );
  }
}

export async function createNoteLocal(payload: NoteWritePayload): Promise<Note> {
  const userId = requireUserId();
  const db = await getDb();
  const now = new Date().toISOString();
  let newId = 0;
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      `INSERT INTO notes (user_id, title, content, pinned, archived, created_at, updated_at)
       VALUES (?, ?, ?, 0, 0, ?, ?)`,
      userId,
      payload.title ?? '',
      payload.content ?? '',
      now,
      now
    );
    newId = res.lastInsertRowId as number;
    await syncLabels(db, newId, payload.label_ids);
    await syncAttachments(db, newId, payload.attachments);
  });
  return getNoteLocal(newId);
}

export async function updateNoteLocal(id: number, patch: NoteWritePayload): Promise<Note> {
  const userId = requireUserId();
  const db = await getDb();
  const existing = await db.getFirstAsync<NoteRow>(
    `SELECT * FROM notes WHERE id = ? AND user_id = ?`,
    id,
    userId
  );
  if (!existing) throw new Error('Note not found');

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const hasAnyChange =
      patch.title !== undefined ||
      patch.content !== undefined ||
      patch.label_ids !== undefined ||
      patch.attachments !== undefined;

    if (hasAnyChange) {
      const sets: string[] = ['updated_at = ?'];
      const params: any[] = [now];
      if (patch.title !== undefined) {
        sets.push('title = ?');
        params.push(patch.title);
      }
      if (patch.content !== undefined) {
        sets.push('content = ?');
        params.push(patch.content);
      }
      params.push(id);
      await db.runAsync(`UPDATE notes SET ${sets.join(', ')} WHERE id = ?`, ...params);
    }
    await syncLabels(db, id, patch.label_ids);
    await syncAttachments(db, id, patch.attachments);
  });
  return getNoteLocal(id);
}

export async function deleteNoteLocal(id: number): Promise<void> {
  const userId = requireUserId();
  const db = await getDb();
  const attachments = await db.getAllAsync<AttachmentRow>(
    `SELECT a.* FROM attachments a
       JOIN notes n ON n.id = a.note_id
      WHERE a.note_id = ? AND n.user_id = ?`,
    id,
    userId
  );
  for (const a of attachments) tryDeleteAttachmentFile(a.url);
  await db.runAsync(`DELETE FROM notes WHERE id = ? AND user_id = ?`, id, userId);
}

async function setNoteFlag(id: number, column: 'pinned' | 'archived', value: boolean): Promise<void> {
  const userId = requireUserId();
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE notes SET ${column} = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    value ? 1 : 0,
    now,
    id,
    userId
  );
}

export const pinNoteLocal = (id: number) => setNoteFlag(id, 'pinned', true);
export const unpinNoteLocal = (id: number) => setNoteFlag(id, 'pinned', false);
export const archiveNoteLocal = (id: number) => setNoteFlag(id, 'archived', true);
export const unarchiveNoteLocal = (id: number) => setNoteFlag(id, 'archived', false);

// ─── labels API ───

export async function listLabelsLocal(query?: { search?: string }): Promise<Label[]> {
  const userId = requireUserId();
  const db = await getDb();
  const params: any[] = [userId];
  let sql = `SELECT * FROM labels WHERE user_id = ?`;
  if (query?.search) {
    sql += ` AND name LIKE ?`;
    params.push(`%${query.search}%`);
  }
  sql += ` ORDER BY name COLLATE NOCASE ASC`;
  const rows = await db.getAllAsync<LabelRow>(sql, ...params);
  return rows.map(mapLabel);
}

export interface LabelWritePayload {
  name: string;
  color: string;
  description?: string;
}

export async function createLabelLocal(payload: LabelWritePayload): Promise<Label> {
  const userId = requireUserId();
  const db = await getDb();
  const now = new Date().toISOString();
  try {
    const res = await db.runAsync(
      `INSERT INTO labels (user_id, name, color, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      userId,
      payload.name,
      payload.color,
      payload.description ?? null,
      now,
      now
    );
    const id = res.lastInsertRowId as number;
    const row = await db.getFirstAsync<LabelRow>('SELECT * FROM labels WHERE id = ?', id);
    return mapLabel(row!);
  } catch (e: any) {
    if (String(e?.message || '').toLowerCase().includes('unique')) {
      const err: any = new Error('A label with this name already exists');
      err.code = 'DUPLICATE_NAME';
      throw err;
    }
    throw e;
  }
}

export async function updateLabelLocal(
  id: number,
  patch: Partial<LabelWritePayload>
): Promise<Label> {
  const userId = requireUserId();
  const db = await getDb();
  const sets: string[] = [];
  const params: any[] = [];
  if (patch.name !== undefined) { sets.push('name = ?'); params.push(patch.name); }
  if (patch.color !== undefined) { sets.push('color = ?'); params.push(patch.color); }
  if (patch.description !== undefined) {
    sets.push('description = ?');
    params.push(patch.description);
  }
  if (sets.length) {
    sets.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id, userId);
    try {
      await db.runAsync(
        `UPDATE labels SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`,
        ...params
      );
    } catch (e: any) {
      if (String(e?.message || '').toLowerCase().includes('unique')) {
        const err: any = new Error('A label with this name already exists');
        err.code = 'DUPLICATE_NAME';
        throw err;
      }
      throw e;
    }
  }
  const row = await db.getFirstAsync<LabelRow>(
    'SELECT * FROM labels WHERE id = ? AND user_id = ?',
    id,
    userId
  );
  if (!row) throw new Error('Label not found');
  return mapLabel(row);
}

export async function deleteLabelLocal(id: number): Promise<void> {
  const userId = requireUserId();
  const db = await getDb();
  await db.runAsync('DELETE FROM labels WHERE id = ? AND user_id = ?', id, userId);
}
