import { File } from 'expo-file-system';
import { Note, NoteAttachment } from '../../types';

// Shared helpers for the Notes feature.

export function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>(\s*)/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// On save, wrap blank-line-separated paragraphs in <p> tags so the
// API content remains HTML round-trippable with the renderer.
export function paragraphsToHtml(text: string): string {
  if (!text) return '';
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p.replace(/\n/g, '<br />')}</p>`)
    .join('');
}

export function snippet(html: string, max = 120): string {
  const text = stripHtml(html).replace(/\s+/g, ' ').trim();
  return text.length > max ? text.slice(0, max).trimEnd() + '…' : text;
}

export function formatNoteDate(value: string): string {
  if (!value) return '';
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T'));
  if (isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatNoteDateTime(value: string): string {
  if (!value) return '';
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T'));
  if (isNaN(d.getTime())) return value;
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} · ${time}`;
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

export const PRESET_LABEL_COLORS = [
  '#EF4444', // red
  '#F59E0B', // amber
  '#10B981', // emerald
  '#3B82F6', // blue
  '#6366F1', // indigo
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#6B7280', // gray
];

// ───── PDF rendering ─────

function escapeHtml(s: string): string {
  return s.replace(/[<>&"']/g, (c) =>
    c === '<' ? '&lt;' :
    c === '>' ? '&gt;' :
    c === '&' ? '&amp;' :
    c === '"' ? '&quot;' :
    '&#039;'
  );
}

async function fileToDataUri(uri: string, mime: string): Promise<string | null> {
  if (!uri.startsWith('file://')) return null;
  try {
    const f = new File(uri);
    if (!f.exists) return null;
    const data = await f.base64();
    return `data:${mime || 'application/octet-stream'};base64,${data}`;
  } catch {
    return null;
  }
}

function isImageAttachment(a: NoteAttachment): boolean {
  return !!a.mime_type && a.mime_type.startsWith('image/');
}

function isPdfAttachment(a: NoteAttachment): boolean {
  return (a.mime_type?.includes('pdf') ?? false) || /\.pdf(\?|$)/i.test(a.filename || '');
}

/**
 * Build a print-ready HTML document for a note that mirrors the visual layout
 * of the in-app detail screen: title + label chips, meta row (date / pinned /
 * archived), the rich-text content, and an attachments section. Image
 * attachments are inlined as data URIs so the PDF is fully self-contained;
 * non-image attachments render as labelled rows.
 */
export async function buildNotePdfHtml(note: Note): Promise<string> {
  const safeTitle = escapeHtml(note.title || 'Untitled');
  const dateText = escapeHtml(formatNoteDateTime(note.updated_at || note.created_at));

  // Label chips
  const labelChips = (note.labels || [])
    .map(
      (l) =>
        `<span class="chip" style="background:${escapeHtml(l.color)}22;color:${escapeHtml(l.color)};">` +
        `<span class="dot" style="background:${escapeHtml(l.color)};"></span>` +
        `<span>${escapeHtml(l.name)}</span>` +
        `</span>`
    )
    .join('');

  // Meta row pieces
  const metaPieces: string[] = [
    `<span class="meta-item"><span class="meta-icon">📅</span>${dateText}</span>`,
  ];
  if (note.pinned) {
    metaPieces.push(
      `<span class="meta-item meta-pinned"><span class="meta-icon">🔖</span>Pinned</span>`
    );
  }
  if (note.archived) {
    metaPieces.push(
      `<span class="meta-item meta-archived"><span class="meta-icon">🗄</span>Archived</span>`
    );
  }

  // Attachments
  let attachmentsHtml = '';
  if (note.attachments?.length) {
    const imageItems: string[] = [];
    const fileItems: string[] = [];
    for (const a of note.attachments) {
      if (isImageAttachment(a)) {
        const data = a.url ? await fileToDataUri(a.url, a.mime_type || 'image/png') : null;
        if (data) {
          imageItems.push(
            `<div class="attach-image"><img src="${data}" alt="${escapeHtml(a.filename || '')}" /></div>`
          );
        } else {
          fileItems.push(
            `<div class="file-row"><span class="file-icon">🖼</span>` +
              `<span class="file-name">${escapeHtml(a.filename || `Attachment #${a.id}`)}</span></div>`
          );
        }
      } else {
        const icon = isPdfAttachment(a) ? '📄' : '📎';
        fileItems.push(
          `<div class="file-row"><span class="file-icon">${icon}</span>` +
            `<span class="file-name">${escapeHtml(a.filename || `Attachment #${a.id}`)}</span></div>`
        );
      }
    }
    attachmentsHtml =
      `<div class="attach-section">` +
      `<div class="section-label">Attachments</div>` +
      (imageItems.length ? `<div class="attach-grid">${imageItems.join('')}</div>` : '') +
      (fileItems.length ? `<div class="file-list">${fileItems.join('')}</div>` : '') +
      `</div>`;
  }

  const styles = `
    @page { margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #FFFFFF;
      color: #111827;
      margin: 0;
      padding: 0;
      line-height: 1.55;
      font-size: 12pt;
    }
    .card {
      background: #FFFFFF;
      padding: 0;
    }
    .title-row {
      display: flex;
      align-items: flex-start;
      gap: 10pt;
      margin-bottom: 6pt;
    }
    .title {
      flex: 1;
      font-size: 18pt;
      font-weight: 700;
      color: #111827;
      margin: 0;
      line-height: 1.3;
    }
    .title-labels {
      display: flex;
      flex-wrap: wrap;
      gap: 4pt;
      max-width: 50%;
      justify-content: flex-end;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 5pt;
      padding: 3pt 8pt;
      border-radius: 999pt;
      font-size: 9pt;
      font-weight: 600;
      white-space: nowrap;
    }
    .dot {
      display: inline-block;
      width: 7pt;
      height: 7pt;
      border-radius: 50%;
    }
    .meta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6pt 14pt;
      color: #6B7280;
      font-size: 10pt;
      margin-bottom: 12pt;
    }
    .meta-item { display: inline-flex; align-items: center; gap: 4pt; }
    .meta-icon { font-size: 10pt; }
    .meta-pinned { color: #F59E0B; }
    .meta-archived { color: #9CA3AF; }
    .divider {
      border: 0;
      border-top: 1px solid #E5E7EB;
      margin: 12pt 0 14pt;
    }
    .content {
      color: #111827;
      font-size: 12pt;
      line-height: 1.6;
    }
    .content p { margin: 0 0 8pt 0; }
    .content h1 { font-size: 18pt; margin: 14pt 0 6pt; }
    .content h2 { font-size: 15pt; margin: 12pt 0 6pt; }
    .content h3 { font-size: 13pt; margin: 10pt 0 4pt; }
    .content h4 { font-size: 12pt; margin: 10pt 0 4pt; }
    .content ul, .content ol { padding-left: 22pt; margin: 0 0 8pt 0; }
    .content li { margin-bottom: 3pt; }
    .content blockquote {
      margin: 0 0 8pt 0;
      padding: 6pt 12pt;
      border-left: 3pt solid #4F46E5;
      color: #6B7280;
      background: rgba(0,0,0,0.03);
      border-radius: 4pt;
    }
    .content code {
      background: rgba(0,0,0,0.06);
      padding: 1pt 5pt;
      border-radius: 4pt;
      font-family: ui-monospace, Menlo, Consolas, monospace;
      font-size: 11pt;
    }
    .content pre {
      background: rgba(0,0,0,0.05);
      padding: 8pt 10pt;
      border-radius: 6pt;
      white-space: pre-wrap;
      margin: 0 0 8pt 0;
    }
    .content pre code { background: transparent; padding: 0; }
    .content img { max-width: 100%; height: auto; border-radius: 6pt; }
    .content a { color: #4F46E5; text-decoration: underline; }
    .content table { border-collapse: collapse; width: 100%; margin: 0 0 8pt; }
    .content th, .content td { border: 1px solid #E5E7EB; padding: 4pt 6pt; text-align: left; }
    .content th { background: rgba(0,0,0,0.04); }
    .attach-section {
      margin-top: 14pt;
      padding-top: 12pt;
      border-top: 1px solid #E5E7EB;
    }
    .section-label {
      font-size: 10pt;
      font-weight: 700;
      color: #6B7280;
      text-transform: none;
      margin-bottom: 8pt;
    }
    .attach-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 8pt;
      margin-bottom: 8pt;
    }
    .attach-image {
      width: 140pt;
      height: 140pt;
      border-radius: 8pt;
      overflow: hidden;
      background: #F3F4F6;
    }
    .attach-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .file-list { display: flex; flex-direction: column; gap: 6pt; }
    .file-row {
      display: flex;
      align-items: center;
      gap: 8pt;
      background: #F3F4F6;
      padding: 8pt 12pt;
      border-radius: 8pt;
      font-size: 11pt;
    }
    .file-icon { font-size: 14pt; }
    .file-name { flex: 1; color: #111827; word-break: break-word; }
  `;

  const titleRow =
    `<div class="title-row">` +
    `<h1 class="title">${safeTitle}</h1>` +
    (labelChips ? `<div class="title-labels">${labelChips}</div>` : '') +
    `</div>`;

  const metaRow = `<div class="meta-row">${metaPieces.join('')}</div>`;
  const contentBlock = note.content
    ? `<hr class="divider" /><div class="content">${note.content}</div>`
    : '';

  return (
    `<!DOCTYPE html><html><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<style>${styles}</style></head>` +
    `<body><div class="card">` +
    titleRow +
    metaRow +
    contentBlock +
    attachmentsHtml +
    `</div></body></html>`
  );
}
