/**
 * Zero-dependency Web-standard PDF 1.4 generator (returns Uint8Array) for HIPAA,
 * 42 CFR Part 2 and legal fax cover sheets plus printable fax diagnostic test sheets.
 * Runs in Node.js 18+, Deno, Bun, Cloudflare Workers and modern browsers with zero dependencies.
 */

export const DEFAULT_HIPAA_NOTICE =
  'CONFIDENTIALITY NOTICE: This facsimile transmission and any accompanying documents may contain ' +
  'Protected Health Information (PHI) or other confidential information legally protected under HIPAA ' +
  '(45 CFR Parts 160 and 164) and applicable state law. It is intended solely for the named recipient. ' +
  'If you received this transmission in error, any review, copying, disclosure or distribution is strictly ' +
  'prohibited. Please notify the sender immediately using the return contact information above and ' +
  'destroy all copies of this transmission.';

export const PART2_NOTICE =
  'PROHIBITION ON REDISCLOSURE (42 CFR 2.32): This record which has been disclosed to you is protected by ' +
  'Federal confidentiality rules (42 CFR part 2). These rules prohibit you from using or disclosing this ' +
  'record, or testimony that describes the information contained in this record, in any civil, criminal, ' +
  'administrative, or legislative proceedings by any Federal, State, or local authority, against the ' +
  'patient, unless authorized by the consent of the patient, except as provided at 42 CFR 2.12(c)(5) or ' +
  'as authorized by a court in accordance with 42 CFR 2.64 or 2.65. In addition, the Federal rules ' +
  'prohibit you from making any other use or disclosure of this record unless at least one of the ' +
  'following applies: (i) Further use or disclosure is expressly permitted by the written consent of the ' +
  'individual whose information is being disclosed in this record or as otherwise permitted by 42 CFR ' +
  'part 2; (ii) You are a covered entity or business associate and have received the record for ' +
  'treatment, payment, or health care operations; or (iii) You have received the record from a covered ' +
  'entity or business associate as permitted by 45 CFR part 164, subparts A and E. A general ' +
  'authorization for the release of medical or other information is NOT sufficient to meet the required ' +
  'elements of written consent to further use or redisclose the record (see 42 CFR 2.31).';

export const LEGAL_NOTICE =
  'PRIVILEGED AND CONFIDENTIAL: This facsimile transmission and any accompanying documents may contain ' +
  'information protected by the attorney-client privilege, the attorney work product doctrine or other ' +
  'applicable confidentiality rules. It is intended solely for the named recipient. If you are not the ' +
  'intended recipient, any review, copying, disclosure or distribution is strictly prohibited. Please ' +
  'notify the sender immediately using the contact details above and destroy all copies of this transmission.';

export const NOTICE_PRESETS = Object.freeze({
  hipaa: DEFAULT_HIPAA_NOTICE,
  part2: PART2_NOTICE,
  legal: LEGAL_NOTICE,
});

const SUBTITLE_BY_PRESET = Object.freeze({
  hipaa: 'CONFIDENTIAL HEALTHCARE TRANSMISSION',
  part2: 'CONFIDENTIAL TRANSMISSION (42 CFR PART 2)',
  legal: 'PRIVILEGED & CONFIDENTIAL LEGAL TRANSMISSION',
});

const PAPER_DIMS = Object.freeze({
  letter: { width: 612, height: 792 },
  a4: { width: 595, height: 842 },
});

const MARGIN = 54;
const UTF8 = new TextEncoder();

function resolvePaper(paper) {
  const key = String(paper || 'letter').trim().toLowerCase();
  return PAPER_DIMS[key] || PAPER_DIMS.letter;
}

function resolvePreset(preset) {
  const key = String(preset || 'hipaa').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(NOTICE_PRESETS, key) ? key : 'hipaa';
}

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

function concatBytes(arrays) {
  let total = 0;
  for (const a of arrays) total += a.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const a of arrays) {
    out.set(a, pos);
    pos += a.length;
  }
  return out;
}

function buildSinglePagePdf(contentStream, title, pageW, pageH) {
  const streamBytes = UTF8.encode(contentStream);
  const safeTitle = pdfEscape(title || 'Document');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${contentStream}endstream\nendobj\n`,
    `7 0 obj\n<< /Title (${safeTitle}) /Producer (hipaa-fax-cover-sheet) >>\nendobj\n`,
  ];

  const header = new Uint8Array([
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
    0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
  ]);
  const chunks = [header];
  let offset = header.length;
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(offset);
    const b = UTF8.encode(obj);
    chunks.push(b);
    offset += b.length;
  }

  const xrefOffset = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(UTF8.encode(xref + trailer));
  return concatBytes(chunks);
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
 * Generates a US Letter or A4 HIPAA / 42 CFR Part 2 / legal fax cover sheet PDF as Uint8Array.
 */
export function generateCoverSheetBytes(options = {}) {
  const opts = options ?? {};
  const { width: pageW, height: pageH } = resolvePaper(opts.paper);
  const dy = pageH - 792;
  const presetKey = resolvePreset(opts.preset);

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
  const notice = opts.notice || NOTICE_PRESETS[presetKey];
  const subtitle = opts.subtitle || SUBTITLE_BY_PRESET[presetKey];

  const pageCount =
    typeof rawPages !== 'boolean' && Number.isInteger(Number(rawPages)) && Number(rawPages) > 0
      ? Number(rawPages)
      : 1;
  let s = '';

  // Header band
  const metaX = pageW - 198;
  s += cmdText('F2', 20, MARGIN, 724 + dy, 'FACSIMILE COVER SHEET', 0.08);
  s += cmdText('F1', 9.5, MARGIN, 707 + dy, clampField(subtitle, 50), 0.35);
  s += cmdText('F2', 9.5, metaX, 728 + dy, 'DATE:', 0.3);
  s += cmdText('F1', 10, metaX + 38, 728 + dy, clampField(dateStr, 20), 0.08);
  s += cmdText('F2', 9.5, metaX, 711 + dy, 'PAGES:', 0.3);
  s += cmdText('F1', 10, metaX + 44, 711 + dy, `${pageCount} (including cover)`, 0.08);
  s += cmdLine(MARGIN, 694 + dy, pageW - MARGIN, 694 + dy, 1.5, 0.1);

  // Two-column TO / FROM block
  const colLeft = MARGIN;
  const colRight = pageW === 612 ? 320 : 312;
  const colLeftEnd = colRight - 26;
  const colMaxChars = pageW === 612 ? 38 : 36;
  const fieldRows = [
    ['TO', toName, 'FROM', fromName],
    ['ORGANIZATION', toOrganization, 'ORGANIZATION', fromOrganization],
    ['FAX NUMBER', toFax, 'FAX NUMBER', fromFax],
    ['PHONE', toPhone, 'PHONE', fromPhone],
  ];

  let y = 666 + dy;
  for (const [lLabel, lVal, rLabel, rVal] of fieldRows) {
    s += cmdText('F2', 8, colLeft, y + 11, lLabel, 0.42);
    s += cmdText('F1', 11, colLeft, y - 3, clampField(lVal, colMaxChars), 0.08);
    s += cmdLine(colLeft, y - 9, colLeftEnd, y - 9, 0.5, 0.78);

    s += cmdText('F2', 8, colRight, y + 11, rLabel, 0.42);
    s += cmdText('F1', 11, colRight, y - 3, clampField(rVal, colMaxChars), 0.08);
    s += cmdLine(colRight, y - 9, pageW - MARGIN, y - 9, 0.5, 0.78);
    y -= 36;
  }

  // Subject
  y -= 8;
  const subjectMaxChars = pageW === 612 ? 76 : 72;
  const cleanSubject = clampField(subject, subjectMaxChars);
  s += cmdText('F2', 8, MARGIN, y + 11, 'SUBJECT / REFERENCE (AVOID SENSITIVE CLINICAL DETAIL ON COVER)', 0.42);
  s += cmdText('F2', 11.5, MARGIN, y - 4, cleanSubject, 0.08);
  s += cmdLine(MARGIN, y - 11, pageW - MARGIN, y - 11, 0.6, 0.72);

  // Status checkboxes
  y -= 36;
  const flagDefs = [
    ['urgent', 'Urgent'],
    ['forReview', 'For Review'],
    ['pleaseComment', 'Please Comment'],
    ['pleaseReply', 'Please Reply'],
  ];
  const flagStep = pageW === 612 ? 126 : 122;
  let cx = MARGIN;
  for (const [key, label] of flagDefs) {
    const checked = Boolean(flags && flags[key]);
    s += cmdRect(cx, y - 2, 10, 10, { strokeGray: 0.2, lineWidth: 0.9, fillGray: checked ? 0.12 : null });
    if (checked) {
      s += cmdText('F2', 8, cx + 2.2, y, 'X', 1);
    }
    s += cmdText('F1', 10, cx + 15, y, label, 0.12);
    cx += flagStep;
  }
  s += cmdLine(MARGIN, y - 14, pageW - MARGIN, y - 14, 0.6, 0.78);

  // Compute confidentiality notice box height first so notes never overlap it
  const noticeWrap = pageW === 612 ? 104 : 100;
  const noticeLines = wrapText(notice, noticeWrap).slice(0, 16);
  const boxH = Math.max(82, noticeLines.length * 11.5 + 24);
  const boxY = 58;
  const minNoteY = boxY + boxH + 22;

  // Notes area
  y -= 34;
  s += cmdText('F2', 8, MARGIN, y, 'NOTES / COMMENTS', 0.42);
  y -= 18;
  const noteWrap = pageW === 612 ? 84 : 80;
  const noteLines = wrapText(notes, noteWrap);
  for (const line of noteLines) {
    if (y < minNoteY) break;
    if (line) s += cmdText('F1', 10.5, MARGIN, y, line, 0.1);
    y -= 15;
  }

  // Confidentiality Notice box pinned cleanly at bottom
  s += cmdRect(MARGIN, boxY, pageW - MARGIN * 2, boxH, { strokeGray: 0.35, lineWidth: 0.8, fillGray: 0.965 });
  let ny = boxY + boxH - 17;
  for (const line of noticeLines) {
    s += cmdText('F1', 8.5, MARGIN + 12, ny, line, 0.18);
    ny -= 11.5;
  }

  return buildSinglePagePdf(
    s,
    cleanSubject ? `Fax Cover Sheet - ${cleanSubject}` : 'HIPAA Fax Cover Sheet',
    pageW,
    pageH,
  );
}

/**
 * Generates a 1-page printable fax diagnostic test sheet PDF as Uint8Array.
 */
export function generateTestSheetBytes(options = {}) {
  const opts = options ?? {};
  const { width: pageW, height: pageH } = resolvePaper(opts.paper);
  const dy = pageH - 792;
  const senderLabel = clampField(opts.senderLabel ?? '', 48);
  const testNumber = clampField(opts.testNumber || '1-877-329-3210', 32);
  const dateStr = clampField(
    opts.date == null ? new Date().toISOString().slice(0, 10) : String(opts.date),
    20,
  );

  let s = '';
  const m = 36;
  const mark = 18;

  // Four corner crop marks (0.5 in from physical page edge)
  s += cmdLine(m, pageH - m, m + mark, pageH - m, 1.2, 0);
  s += cmdLine(m, pageH - m, m, pageH - m - mark, 1.2, 0);
  s += cmdLine(pageW - m - mark, pageH - m, pageW - m, pageH - m, 1.2, 0);
  s += cmdLine(pageW - m, pageH - m, pageW - m, pageH - m - mark, 1.2, 0);
  s += cmdLine(m, m, m + mark, m, 1.2, 0);
  s += cmdLine(m, m, m, m + mark, 1.2, 0);
  s += cmdLine(pageW - m - mark, m, pageW - m, m, 1.2, 0);
  s += cmdLine(pageW - m, m, pageW - m, m + mark, 1.2, 0);

  s += cmdText('F2', 20, MARGIN, 718 + dy, 'FAX TRANSMISSION DIAGNOSTIC TEST SHEET', 0);
  s += cmdText('F1', 10, MARGIN, 700 + dy, `Date: ${dateStr}${senderLabel ? `   |   Sender: ${senderLabel}` : ''}`, 0.25);
  s += cmdText('F1', 9.5, MARGIN, 684 + dy, 'Non-sensitive test page (0.5 in corner crop marks verify edge clipping and scaling).', 0.3);
  s += cmdLine(MARGIN, 672 + dy, pageW - MARGIN, 672 + dy, 1.5, 0);

  // Section 1: Typography legibility ladder
  s += cmdText('F2', 10, MARGIN, 648 + dy, '1. TYPOGRAPHY & LEGIBILITY LADDER', 0);
  const ladder = [
    [18, '18 pt: ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789'],
    [14, '14 pt: The quick brown fox jumps over the lazy dog 1234567890'],
    [11, '11 pt: Standard clinical order text legibility check - 0O 1lI 5S 8B'],
    [9, '9 pt: Medication dosage, CPT/ICD codes and fax header legibility check (Fine 204x196 dpi)'],
    [7.5, '7.5 pt: Fine print legibility check - unreadable text at 7.5 pt indicates Standard (98 dpi) or poor scan contrast.'],
  ];
  let y = 622 + dy;
  for (const [sz, sample] of ladder) {
    s += cmdText('F1', sz, MARGIN, y, sample, 0);
    y -= sz + 11;
  }

  // Section 2: Horizontal and vertical resolution bars
  y -= 10;
  s += cmdText('F2', 10, MARGIN, y, '2. RESOLUTION & SCAN-LINE ALIGNMENT BARS', 0);
  y -= 16;
  const hBarEnd = pageW === 612 ? 285 : 277;
  const vBarStart = pageW === 612 ? 315 : 307;
  const vBarCount = pageW === 612 ? 42 : 41;
  for (let i = 0; i < 14; i += 1) {
    const ly = y - i * 4.5;
    s += cmdLine(MARGIN, ly, hBarEnd, ly, i % 2 === 0 ? 1.0 : 0.4, 0);
  }
  for (let i = 0; i < vBarCount; i += 1) {
    const lx = vBarStart + i * 5.6;
    s += cmdLine(lx, y, lx, y - 58.5, i % 2 === 0 ? 1.0 : 0.4, 0);
  }

  // Section 3: Contrast & grayscale dither bars
  y -= 86;
  s += cmdText('F2', 10, MARGIN, y, '3. CONTRAST & DITHERING SCALE (100% BLACK TO 10% GRAY)', 0);
  y -= 48;
  const grays = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9];
  const boxW = (pageW - MARGIN * 2) / grays.length;
  grays.forEach((g, idx) => {
    const bx = MARGIN + idx * boxW;
    s += cmdRect(bx, y, boxW - 4, 34, { strokeGray: 0.2, lineWidth: 0.6, fillGray: g });
    const pct = Math.round((1 - g) * 100);
    s += cmdText('F1', 8.5, bx + 4, y - 12, `${pct}%`, 0.2);
  });

  // Section 4: Loopback instructions
  const footY = 74;
  s += cmdRect(MARGIN, footY, pageW - MARGIN * 2, 92, { strokeGray: 0.3, lineWidth: 0.8, fillGray: 0.965 });
  s += cmdText('F2', 9.5, MARGIN + 12, footY + 72, 'HOW TO VERIFY TWO-WAY FAX TRANSMISSION (NO PHI)', 0.1);
  const instWrap = pageW === 612 ? 98 : 94;
  const inst = wrapText(
    `Send this 1-page test sheet to a two-way loopback fax test line such as ${testNumber} ` +
      '(https://faxpigeon.com/fax-test, free US toll-free utility with zero retention and a 1-page scored return report) ' +
      'or HP 1-888-HPFAXME (1-888-473-2963). Check that all four corner marks remain intact, lines stay sharp and ' +
      'your fax machine receives the return confirmation sheet. Never transmit Protected Health Information to public test lines.',
    instWrap,
  );
  let iy = footY + 56;
  for (const line of inst.slice(0, 5)) {
    s += cmdText('F1', 8.5, MARGIN + 12, iy, line, 0.2);
    iy -= 11.5;
  }

  return buildSinglePagePdf(s, 'Fax Transmission Diagnostic Test Sheet', pageW, pageH);
}

// Browser / edge-runtime aliases matching the main package entry exports
export const generateCoverSheetPdf = generateCoverSheetBytes;
export const generateTestSheetPdf = generateTestSheetBytes;
