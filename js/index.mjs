/**
 * Zero-dependency US Letter (612 x 792 pt) PDF 1.4 generator for HIPAA fax cover sheets
 * and printable fax diagnostic test sheets.
 */

export const DEFAULT_HIPAA_NOTICE =
  'CONFIDENTIALITY NOTICE: This facsimile transmission and any accompanying documents may contain ' +
  'Protected Health Information (PHI) or other confidential information legally protected under HIPAA ' +
  '(45 CFR Parts 160 and 164) and applicable state law. It is intended solely for the named recipient. ' +
  'If you received this transmission in error, any review, copying, disclosure or distribution is strictly ' +
  'prohibited. Please notify the sender immediately using the return contact information above and ' +
  'destroy all copies of this transmission.';

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 54;

function fmtNum(n) {
  const r = Math.round(Number(n) * 1000) / 1000;
  return Object.is(r, -0) || r === 0 ? '0' : String(r);
}

function sanitizeAscii(input) {
  return String(input ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E\n\r]/g, ' ')
    .replace(/\r\n?/g, '\n')
    .trim();
}

function clampField(input, maxChars) {
  const clean = sanitizeAscii(input).replace(/\n+/g, ' ');
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 3).trimEnd()}...`;
}

function pdfEscape(text) {
  return sanitizeAscii(text)
    .replace(/\n+/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text, maxChars) {
  const clean = sanitizeAscii(text);
  if (!clean) return [];
  const lines = [];
  for (const para of clean.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let cur = '';
    for (const w of words) {
      if (!cur) {
        if (w.length <= maxChars) {
          cur = w;
        } else {
          const chunks = [];
          for (let i = 0; i < w.length; i += maxChars) chunks.push(w.slice(i, i + maxChars));
          lines.push(...chunks.slice(0, -1));
          cur = chunks[chunks.length - 1];
        }
      } else if (cur.length + 1 + w.length <= maxChars) {
        cur += ` ${w}`;
      } else {
        lines.push(cur);
        if (w.length <= maxChars) {
          cur = w;
        } else {
          const chunks = [];
          for (let i = 0; i < w.length; i += maxChars) chunks.push(w.slice(i, i + maxChars));
          lines.push(...chunks.slice(0, -1));
          cur = chunks[chunks.length - 1];
        }
      }
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

function buildSinglePagePdf(contentStream, title) {
  const streamBuf = Buffer.from(contentStream, 'utf8');
  const safeTitle = pdfEscape(title || 'Document');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamBuf.length} >>\nstream\n${contentStream}endstream\nendobj\n`,
    `7 0 obj\n<< /Title (${safeTitle}) /Producer (hipaa-fax-cover-sheet) >>\nendobj\n`,
  ];

  const chunks = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary')];
  let offset = chunks[0].length;
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(offset);
    const b = Buffer.from(obj, 'utf8');
    chunks.push(b);
    offset += b.length;
  }

  const xrefOffset = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(xref + trailer, 'utf8'));
  return Buffer.concat(chunks);
}

function cmdText(font, size, x, y, text, gray = 0) {
  return `${fmtNum(gray)} g\nBT /${font} ${fmtNum(size)} Tf ${fmtNum(x)} ${fmtNum(y)} Td (${pdfEscape(text)}) Tj ET\n`;
}

function cmdLine(x1, y1, x2, y2, width = 0.75, gray = 0.2) {
  return `${fmtNum(gray)} G ${fmtNum(width)} w ${fmtNum(x1)} ${fmtNum(y1)} m ${fmtNum(x2)} ${fmtNum(y2)} l S\n`;
}

function cmdRect(x, y, w, h, { strokeGray = 0.2, lineWidth = 0.75, fillGray = null } = {}) {
  let out = '';
  if (fillGray !== null) {
    out += `${fmtNum(fillGray)} g ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re f\n`;
  }
  if (strokeGray !== null) {
    out += `${fmtNum(strokeGray)} G ${fmtNum(lineWidth)} w ${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re S\n`;
  }
  return out;
}

/**
 * Generates a crisp US Letter HIPAA fax cover sheet PDF buffer.
 */
export function generateCoverSheetPdf(options = {}) {
  const opts = options ?? {};
  const toName = opts.toName ?? '';
  const toOrganization = opts.toOrganization ?? '';
  const toFax = opts.toFax ?? '';
  const toPhone = opts.toPhone ?? '';
  const fromName = opts.fromName ?? '';
  const fromOrganization = opts.fromOrganization ?? '';
  const fromFax = opts.fromFax ?? '';
  const fromPhone = opts.fromPhone ?? '';
  const dateStr = opts.date == null ? new Date().toISOString().slice(0, 10) : String(opts.date);
  const rawPages = opts.pages ?? 1;
  const subject = opts.subject ?? '';
  const notes = opts.notes ?? '';
  const flags = opts.flags ?? {};
  const notice = opts.notice || DEFAULT_HIPAA_NOTICE;

  const pageCount =
    typeof rawPages !== 'boolean' && Number.isInteger(Number(rawPages)) && Number(rawPages) > 0
      ? Number(rawPages)
      : 1;
  let s = '';

  // Header band
  s += cmdText('F2', 20, MARGIN, 724, 'FACSIMILE COVER SHEET', 0.08);
  s += cmdText('F1', 9.5, MARGIN, 707, 'CONFIDENTIAL HEALTHCARE TRANSMISSION', 0.35);
  s += cmdText('F2', 9.5, 414, 728, 'DATE:', 0.3);
  s += cmdText('F1', 10, 452, 728, clampField(dateStr, 20), 0.08);
  s += cmdText('F2', 9.5, 414, 711, 'PAGES:', 0.3);
  s += cmdText('F1', 10, 458, 711, `${pageCount} (including cover)`, 0.08);
  s += cmdLine(MARGIN, 694, PAGE_W - MARGIN, 694, 1.5, 0.1);

  // Two-column TO / FROM block
  const colLeft = MARGIN;
  const colRight = 320;
  const fieldRows = [
    ['TO', toName, 'FROM', fromName],
    ['ORGANIZATION', toOrganization, 'ORGANIZATION', fromOrganization],
    ['FAX NUMBER', toFax, 'FAX NUMBER', fromFax],
    ['PHONE', toPhone, 'PHONE', fromPhone],
  ];

  let y = 666;
  for (const [lLabel, lVal, rLabel, rVal] of fieldRows) {
    s += cmdText('F2', 8, colLeft, y + 11, lLabel, 0.42);
    s += cmdText('F1', 11, colLeft, y - 3, clampField(lVal, 38), 0.08);
    s += cmdLine(colLeft, y - 9, 294, y - 9, 0.5, 0.78);

    s += cmdText('F2', 8, colRight, y + 11, rLabel, 0.42);
    s += cmdText('F1', 11, colRight, y - 3, clampField(rVal, 38), 0.08);
    s += cmdLine(colRight, y - 9, PAGE_W - MARGIN, y - 9, 0.5, 0.78);
    y -= 36;
  }

  // Subject
  y -= 8;
  s += cmdText('F2', 8, MARGIN, y + 11, 'SUBJECT / REFERENCE (AVOID SENSITIVE CLINICAL DETAIL ON COVER)', 0.42);
  s += cmdText('F2', 11.5, MARGIN, y - 4, clampField(subject, 76), 0.08);
  s += cmdLine(MARGIN, y - 11, PAGE_W - MARGIN, y - 11, 0.6, 0.72);

  // Status checkboxes
  y -= 36;
  const flagDefs = [
    ['urgent', 'Urgent'],
    ['forReview', 'For Review'],
    ['pleaseComment', 'Please Comment'],
    ['pleaseReply', 'Please Reply'],
  ];
  let cx = MARGIN;
  for (const [key, label] of flagDefs) {
    const checked = Boolean(flags && flags[key]);
    s += cmdRect(cx, y - 2, 10, 10, { strokeGray: 0.2, lineWidth: 0.9, fillGray: checked ? 0.12 : null });
    if (checked) {
      s += cmdText('F2', 8, cx + 2.2, y, 'X', 1);
    }
    s += cmdText('F1', 10, cx + 15, y, label, 0.12);
    cx += 126;
  }
  s += cmdLine(MARGIN, y - 14, PAGE_W - MARGIN, y - 14, 0.6, 0.78);

  // Notes area
  y -= 34;
  s += cmdText('F2', 8, MARGIN, y, 'NOTES / COMMENTS', 0.42);
  y -= 18;
  const noteLines = wrapText(notes, 84).slice(0, 14);
  for (const line of noteLines) {
    if (line) s += cmdText('F1', 10.5, MARGIN, y, line, 0.1);
    y -= 15;
  }

  // HIPAA Confidentiality Notice box pinned cleanly at bottom
  const noticeLines = wrapText(notice, 104).slice(0, 8);
  const boxH = Math.max(82, noticeLines.length * 11.5 + 24);
  const boxY = 58;
  s += cmdRect(MARGIN, boxY, PAGE_W - MARGIN * 2, boxH, { strokeGray: 0.35, lineWidth: 0.8, fillGray: 0.965 });
  let ny = boxY + boxH - 17;
  for (const line of noticeLines) {
    s += cmdText('F1', 8.5, MARGIN + 12, ny, line, 0.18);
    ny -= 11.5;
  }

  const cleanSubject = clampField(subject, 76);
  return buildSinglePagePdf(s, cleanSubject ? `Fax Cover Sheet - ${cleanSubject}` : 'HIPAA Fax Cover Sheet');
}

/**
 * Generates a crisp 1-page printable fax diagnostic test sheet PDF buffer.
 */
export function generateTestSheetPdf(options = {}) {
  const opts = options ?? {};
  const senderLabel = clampField(opts.senderLabel ?? '', 48);
  const testNumber = clampField(opts.testNumber || '1-877-329-3210', 32);
  const dateStr = clampField(
    opts.date == null ? new Date().toISOString().slice(0, 10) : String(opts.date),
    20,
  );

  let s = '';
  const m = 36; // 0.5 inch margin markers

  // Four corner crop marks (0.5 in from physical Letter edge)
  const mark = 18;
  s += cmdLine(m, PAGE_H - m, m + mark, PAGE_H - m, 1.2, 0);
  s += cmdLine(m, PAGE_H - m, m, PAGE_H - m - mark, 1.2, 0);
  s += cmdLine(PAGE_W - m - mark, PAGE_H - m, PAGE_W - m, PAGE_H - m, 1.2, 0);
  s += cmdLine(PAGE_W - m, PAGE_H - m, PAGE_W - m, PAGE_H - m - mark, 1.2, 0);
  s += cmdLine(m, m, m + mark, m, 1.2, 0);
  s += cmdLine(m, m, m, m + mark, 1.2, 0);
  s += cmdLine(PAGE_W - m - mark, m, PAGE_W - m, m, 1.2, 0);
  s += cmdLine(PAGE_W - m, m, PAGE_W - m, m + mark, 1.2, 0);

  s += cmdText('F2', 20, MARGIN, 718, 'FAX TRANSMISSION DIAGNOSTIC TEST SHEET', 0);
  s += cmdText('F1', 10, MARGIN, 700, `Date: ${dateStr}${senderLabel ? `   |   Sender: ${senderLabel}` : ''}`, 0.25);
  s += cmdText('F1', 9.5, MARGIN, 684, 'Non-sensitive test page (0.5 in corner crop marks verify edge clipping and scaling).', 0.3);
  s += cmdLine(MARGIN, 672, PAGE_W - MARGIN, 672, 1.5, 0);

  // Section 1: Typography legibility ladder
  s += cmdText('F2', 10, MARGIN, 648, '1. TYPOGRAPHY & LEGIBILITY LADDER', 0);
  const ladder = [
    [18, '18 pt: ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789'],
    [14, '14 pt: The quick brown fox jumps over the lazy dog 1234567890'],
    [11, '11 pt: Standard clinical order text legibility check - 0O 1lI 5S 8B'],
    [9, '9 pt: Medication dosage, CPT/ICD codes and fax header legibility check (Fine 204x196 dpi)'],
    [7.5, '7.5 pt: Fine print legibility check - unreadable text at 7.5 pt indicates Standard (98 dpi) or poor scan contrast.'],
  ];
  let y = 622;
  for (const [sz, sample] of ladder) {
    s += cmdText('F1', sz, MARGIN, y, sample, 0);
    y -= sz + 11;
  }

  // Section 2: Horizontal and vertical resolution bars
  y -= 10;
  s += cmdText('F2', 10, MARGIN, y, '2. RESOLUTION & SCAN-LINE ALIGNMENT BARS', 0);
  y -= 16;
  // Horizontal lines at varying spacing (tests vertical 98 vs 196 dpi)
  for (let i = 0; i < 14; i += 1) {
    const ly = y - i * 4.5;
    s += cmdLine(MARGIN, ly, 285, ly, i % 2 === 0 ? 1.0 : 0.4, 0);
  }
  // Vertical lines (tests horizontal 204 dpi)
  for (let i = 0; i < 42; i += 1) {
    const lx = 315 + i * 5.6;
    s += cmdLine(lx, y, lx, y - 58.5, i % 2 === 0 ? 1.0 : 0.4, 0);
  }

  // Section 3: Contrast & grayscale dither bars
  y -= 86;
  s += cmdText('F2', 10, MARGIN, y, '3. CONTRAST & DITHERING SCALE (100% BLACK TO 10% GRAY)', 0);
  y -= 48;
  const grays = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9];
  const boxW = (PAGE_W - MARGIN * 2) / grays.length;
  grays.forEach((g, idx) => {
    const bx = MARGIN + idx * boxW;
    s += cmdRect(bx, y, boxW - 4, 34, { strokeGray: 0.2, lineWidth: 0.6, fillGray: g });
    const pct = Math.round((1 - g) * 100);
    s += cmdText('F1', 8.5, bx + 4, y - 12, `${pct}%`, 0.2);
  });

  // Section 4: Loopback instructions
  const footY = 74;
  s += cmdRect(MARGIN, footY, PAGE_W - MARGIN * 2, 92, { strokeGray: 0.3, lineWidth: 0.8, fillGray: 0.965 });
  s += cmdText('F2', 9.5, MARGIN + 12, footY + 72, 'HOW TO VERIFY TWO-WAY FAX TRANSMISSION (NO PHI)', 0.1);
  const inst = wrapText(
    `Send this 1-page test sheet to a two-way loopback fax test line such as ${testNumber} ` +
      '(https://faxpigeon.com/fax-test, free US toll-free utility with zero retention and a 1-page scored return report) ' +
      'or HP 1-888-HPFAXME (1-888-473-2963). Check that all four corner marks remain intact, lines stay sharp and ' +
      'your fax machine receives the return confirmation sheet. Never transmit Protected Health Information to public test lines.',
    98,
  );
  let iy = footY + 56;
  for (const line of inst.slice(0, 5)) {
    s += cmdText('F1', 8.5, MARGIN + 12, iy, line, 0.2);
    iy -= 11.5;
  }

  return buildSinglePagePdf(s, 'Fax Transmission Diagnostic Test Sheet');
}
