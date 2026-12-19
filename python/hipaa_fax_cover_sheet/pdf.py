"""Pure-Python zero-dependency US Letter / A4 PDF 1.4 generator."""

from __future__ import annotations

from datetime import datetime, timezone
import re
from typing import Dict, List, Optional, Tuple

DEFAULT_HIPAA_NOTICE = (
    "CONFIDENTIALITY NOTICE: This facsimile transmission and any accompanying documents may contain "
    "Protected Health Information (PHI) or other confidential information legally protected under HIPAA "
    "(45 CFR Parts 160 and 164) and applicable state law. It is intended solely for the named recipient. "
    "If you received this transmission in error, any review, copying, disclosure or distribution is strictly "
    "prohibited. Please notify the sender immediately using the return contact information above and "
    "destroy all copies of this transmission."
)

PART2_NOTICE = (
    "PROHIBITION ON REDISCLOSURE (42 CFR 2.32): This record which has been disclosed to you is protected by "
    "Federal confidentiality rules (42 CFR part 2). These rules prohibit you from using or disclosing this "
    "record, or testimony that describes the information contained in this record, in any civil, criminal, "
    "administrative, or legislative proceedings by any Federal, State, or local authority, against the "
    "patient, unless authorized by the consent of the patient, except as provided at 42 CFR 2.12(c)(5) or "
    "as authorized by a court in accordance with 42 CFR 2.64 or 2.65. In addition, the Federal rules "
    "prohibit you from making any other use or disclosure of this record unless at least one of the "
    "following applies: (i) Further use or disclosure is expressly permitted by the written consent of the "
    "individual whose information is being disclosed in this record or as otherwise permitted by 42 CFR "
    "part 2; (ii) You are a covered entity or business associate and have received the record for "
    "treatment, payment, or health care operations; or (iii) You have received the record from a covered "
    "entity or business associate as permitted by 45 CFR part 164, subparts A and E. A general "
    "authorization for the release of medical or other information is NOT sufficient to meet the required "
    "elements of written consent to further use or redisclose the record (see 42 CFR 2.31)."
)

LEGAL_NOTICE = (
    "PRIVILEGED AND CONFIDENTIAL: This facsimile transmission and any accompanying documents may contain "
    "information protected by the attorney-client privilege, the attorney work product doctrine or other "
    "applicable confidentiality rules. It is intended solely for the named recipient. If you are not the "
    "intended recipient, any review, copying, disclosure or distribution is strictly prohibited. Please "
    "notify the sender immediately using the contact details above and destroy all copies of this transmission."
)

NOTICE_PRESETS: Dict[str, str] = {
    "hipaa": DEFAULT_HIPAA_NOTICE,
    "part2": PART2_NOTICE,
    "legal": LEGAL_NOTICE,
}

_SUBTITLE_BY_PRESET: Dict[str, str] = {
    "hipaa": "CONFIDENTIAL HEALTHCARE TRANSMISSION",
    "part2": "CONFIDENTIAL TRANSMISSION (42 CFR PART 2)",
    "legal": "PRIVILEGED & CONFIDENTIAL LEGAL TRANSMISSION",
}

_PAPER_DIMS: Dict[str, Tuple[int, int]] = {
    "letter": (612, 792),
    "a4": (595, 842),
}

_MARGIN = 54


def _resolve_paper(paper: Optional[str]) -> Tuple[int, int]:
    key = str(paper or "letter").strip().lower()
    return _PAPER_DIMS.get(key, _PAPER_DIMS["letter"])


def _resolve_preset(preset: Optional[str]) -> str:
    key = str(preset or "hipaa").strip().lower()
    return key if key in NOTICE_PRESETS else "hipaa"


def _fmt_num(n: float) -> str:
    r = round(float(n), 3)
    if r == 0:
        return "0"
    if r.is_integer():
        return str(int(r))
    return f"{r:.3f}".rstrip("0").rstrip(".")


def _sanitize_ascii(text: Optional[str]) -> str:
    s = "" if text is None else str(text)
    s = s.replace("\u2018", "'").replace("\u2019", "'")
    s = s.replace("\u201c", '"').replace("\u201d", '"')
    s = s.replace("\u2013", "-").replace("\u2014", "-")
    s = re.sub(r"[^\x20-\x7e\n\r]", " ", s)
    s = s.replace("\r\n", "\n").replace("\r", "\n")
    return s.strip()


def _clamp_field(text: Optional[str], max_chars: int) -> str:
    clean = re.sub(r"\n+", " ", _sanitize_ascii(text))
    if len(clean) <= max_chars:
        return clean
    return f"{clean[: max_chars - 3].rstrip()}..."


def _pdf_escape(text: Optional[str]) -> str:
    return (
        re.sub(r"\n+", " ", _sanitize_ascii(text))
        .replace("\\", "\\\\")
        .replace("(", "\\(")
        .replace(")", "\\)")
    )


def _wrap_text(text: Optional[str], max_chars: int) -> List[str]:
    clean = _sanitize_ascii(text)
    if not clean:
        return []
    lines: List[str] = []
    for para in clean.split("\n"):
        words = [w for w in para.split() if w]
        if not words:
            lines.append("")
            continue
        cur = ""
        for w in words:
            if not cur:
                if len(w) <= max_chars:
                    cur = w
                else:
                    chunks = [w[i : i + max_chars] for i in range(0, len(w), max_chars)]
                    lines.extend(chunks[:-1])
                    cur = chunks[-1]
            elif len(cur) + 1 + len(w) <= max_chars:
                cur = f"{cur} {w}"
            else:
                lines.append(cur)
                if len(w) <= max_chars:
                    cur = w
                else:
                    chunks = [w[i : i + max_chars] for i in range(0, len(w), max_chars)]
                    lines.extend(chunks[:-1])
                    cur = chunks[-1]
        if cur:
            lines.append(cur)
    return lines


def _build_single_page_pdf(content_stream: str, title: str, page_w: int, page_h: int) -> bytes:
    stream_bytes = content_stream.encode("utf-8")
    safe_title = _pdf_escape(title or "Document")
    objects = [
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        f"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {page_w} {page_h}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
        "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
        f"6 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n{content_stream}endstream\nendobj\n",
        f"7 0 obj\n<< /Title ({safe_title}) /Producer (hipaa-fax-cover-sheet) >>\nendobj\n",
    ]
    header = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"
    chunks = [header]
    offset = len(header)
    offsets = [0]
    for obj in objects:
        offsets.append(offset)
        b = obj.encode("utf-8")
        chunks.append(b)
        offset += len(b)

    xref_offset = offset
    xref_lines = [f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"]
    for off in offsets[1:]:
        xref_lines.append(f"{off:010d} 00000 n \n")
    trailer = (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R /Info 7 0 R >>\n"
        f"startxref\n{xref_offset}\n%%EOF\n"
    )
    chunks.append(("".join(xref_lines) + trailer).encode("utf-8"))
    return b"".join(chunks)


def _cmd_text(font: str, size: float, x: float, y: float, text: str, gray: float = 0.0) -> str:
    return (
        f"{_fmt_num(gray)} g\n"
        f"BT /{font} {_fmt_num(size)} Tf {_fmt_num(x)} {_fmt_num(y)} Td ({_pdf_escape(text)}) Tj ET\n"
    )


def _cmd_line(x1: float, y1: float, x2: float, y2: float, width: float = 0.75, gray: float = 0.2) -> str:
    return (
        f"{_fmt_num(gray)} G {_fmt_num(width)} w "
        f"{_fmt_num(x1)} {_fmt_num(y1)} m {_fmt_num(x2)} {_fmt_num(y2)} l S\n"
    )


def _cmd_rect(
    x: float,
    y: float,
    w: float,
    h: float,
    *,
    stroke_gray: Optional[float] = 0.2,
    line_width: float = 0.75,
    fill_gray: Optional[float] = None,
) -> str:
    out = ""
    if fill_gray is not None:
        out += f"{_fmt_num(fill_gray)} g {_fmt_num(x)} {_fmt_num(y)} {_fmt_num(w)} {_fmt_num(h)} re f\n"
    if stroke_gray is not None:
        out += (
            f"{_fmt_num(stroke_gray)} G {_fmt_num(line_width)} w "
            f"{_fmt_num(x)} {_fmt_num(y)} {_fmt_num(w)} {_fmt_num(h)} re S\n"
        )
    return out


def _utc_today_iso() -> str:
    return datetime.now(timezone.utc).date().isoformat()


def generate_cover_sheet_pdf(
    *,
    to_name: str = "",
    to_organization: str = "",
    to_fax: str = "",
    to_phone: str = "",
    from_name: str = "",
    from_organization: str = "",
    from_fax: str = "",
    from_phone: str = "",
    date: Optional[str] = None,
    pages: int = 1,
    subject: str = "",
    notes: str = "",
    flags: Optional[Dict[str, bool]] = None,
    preset: str = "hipaa",
    paper: str = "letter",
    subtitle: Optional[str] = None,
    notice: Optional[str] = None,
) -> bytes:
    """Return a single-page US Letter or A4 HIPAA / 42 CFR Part 2 / legal fax cover sheet PDF as bytes."""
    page_w, page_h = _resolve_paper(paper)
    dy = page_h - 792
    preset_key = _resolve_preset(preset)

    date_str = str(date) if date is not None else _utc_today_iso()
    page_count = pages if isinstance(pages, int) and not isinstance(pages, bool) and pages > 0 else 1
    flag_map = flags or {}
    notice_text = notice if notice else NOTICE_PRESETS[preset_key]
    subtitle_text = subtitle if subtitle else _SUBTITLE_BY_PRESET[preset_key]

    parts: List[str] = []
    meta_x = page_w - 198
    parts.append(_cmd_text("F2", 20, _MARGIN, 724 + dy, "FACSIMILE COVER SHEET", 0.08))
    parts.append(_cmd_text("F1", 9.5, _MARGIN, 707 + dy, _clamp_field(subtitle_text, 50), 0.35))
    parts.append(_cmd_text("F2", 9.5, meta_x, 728 + dy, "DATE:", 0.3))
    parts.append(_cmd_text("F1", 10, meta_x + 38, 728 + dy, _clamp_field(date_str, 20), 0.08))
    parts.append(_cmd_text("F2", 9.5, meta_x, 711 + dy, "PAGES:", 0.3))
    parts.append(_cmd_text("F1", 10, meta_x + 44, 711 + dy, f"{page_count} (including cover)", 0.08))
    parts.append(_cmd_line(_MARGIN, 694 + dy, page_w - _MARGIN, 694 + dy, 1.5, 0.1))

    col_left = _MARGIN
    col_right = 320 if page_w == 612 else 312
    col_left_end = col_right - 26
    col_max_chars = 38 if page_w == 612 else 36
    rows = [
        ("TO", to_name, "FROM", from_name),
        ("ORGANIZATION", to_organization, "ORGANIZATION", from_organization),
        ("FAX NUMBER", to_fax, "FAX NUMBER", from_fax),
        ("PHONE", to_phone, "PHONE", from_phone),
    ]
    y = 666 + dy
    for l_label, l_val, r_label, r_val in rows:
        parts.append(_cmd_text("F2", 8, col_left, y + 11, l_label, 0.42))
        parts.append(_cmd_text("F1", 11, col_left, y - 3, _clamp_field(l_val, col_max_chars), 0.08))
        parts.append(_cmd_line(col_left, y - 9, col_left_end, y - 9, 0.5, 0.78))

        parts.append(_cmd_text("F2", 8, col_right, y + 11, r_label, 0.42))
        parts.append(_cmd_text("F1", 11, col_right, y - 3, _clamp_field(r_val, col_max_chars), 0.08))
        parts.append(_cmd_line(col_right, y - 9, page_w - _MARGIN, y - 9, 0.5, 0.78))
        y -= 36

    y -= 8
    subject_max_chars = 76 if page_w == 612 else 72
    clean_subject = _clamp_field(subject, subject_max_chars)
    parts.append(_cmd_text("F2", 8, _MARGIN, y + 11, "SUBJECT / REFERENCE (AVOID SENSITIVE CLINICAL DETAIL ON COVER)", 0.42))
    parts.append(_cmd_text("F2", 11.5, _MARGIN, y - 4, clean_subject, 0.08))
    parts.append(_cmd_line(_MARGIN, y - 11, page_w - _MARGIN, y - 11, 0.6, 0.72))

    y -= 36
    flag_defs = [
        ("urgent", "Urgent"),
        ("for_review", "For Review"),
        ("please_comment", "Please Comment"),
        ("please_reply", "Please Reply"),
    ]
    flag_step = 126 if page_w == 612 else 122
    cx = _MARGIN
    for key, label in flag_defs:
        checked = bool(flag_map.get(key))
        parts.append(_cmd_rect(cx, y - 2, 10, 10, stroke_gray=0.2, line_width=0.9, fill_gray=0.12 if checked else None))
        if checked:
            parts.append(_cmd_text("F2", 8, cx + 2.2, y, "X", 1.0))
        parts.append(_cmd_text("F1", 10, cx + 15, y, label, 0.12))
        cx += flag_step
    parts.append(_cmd_line(_MARGIN, y - 14, page_w - _MARGIN, y - 14, 0.6, 0.78))

    notice_wrap = 104 if page_w == 612 else 100
    notice_lines = _wrap_text(notice_text, notice_wrap)[:16]
    box_h = max(82.0, len(notice_lines) * 11.5 + 24.0)
    box_y = 58.0
    min_note_y = box_y + box_h + 22.0

    y -= 34
    parts.append(_cmd_text("F2", 8, _MARGIN, y, "NOTES / COMMENTS", 0.42))
    y -= 18
    note_wrap = 84 if page_w == 612 else 80
    for line in _wrap_text(notes, note_wrap):
        if y < min_note_y:
            break
        if line:
            parts.append(_cmd_text("F1", 10.5, _MARGIN, y, line, 0.1))
        y -= 15

    parts.append(_cmd_rect(_MARGIN, box_y, page_w - _MARGIN * 2, box_h, stroke_gray=0.35, line_width=0.8, fill_gray=0.965))
    ny = box_y + box_h - 17.0
    for line in notice_lines:
        parts.append(_cmd_text("F1", 8.5, _MARGIN + 12, ny, line, 0.18))
        ny -= 11.5

    title = f"Fax Cover Sheet - {clean_subject}" if clean_subject else "HIPAA Fax Cover Sheet"
    return _build_single_page_pdf("".join(parts), title, page_w, page_h)


def generate_test_sheet_pdf(
    *,
    sender_label: str = "",
    test_number: str = "1-877-329-3210",
    date: Optional[str] = None,
    paper: str = "letter",
) -> bytes:
    """Return a single-page US Letter or A4 printable fax diagnostic test sheet PDF as bytes."""
    page_w, page_h = _resolve_paper(paper)
    dy = page_h - 792
    clean_sender = _clamp_field(sender_label, 48)
    clean_test_number = _clamp_field(test_number or "1-877-329-3210", 32)
    date_str = _clamp_field(str(date) if date is not None else _utc_today_iso(), 20)
    parts: List[str] = []
    m = 36
    mark = 18

    parts.append(_cmd_line(m, page_h - m, m + mark, page_h - m, 1.2, 0.0))
    parts.append(_cmd_line(m, page_h - m, m, page_h - m - mark, 1.2, 0.0))
    parts.append(_cmd_line(page_w - m - mark, page_h - m, page_w - m, page_h - m, 1.2, 0.0))
    parts.append(_cmd_line(page_w - m, page_h - m, page_w - m, page_h - m - mark, 1.2, 0.0))
    parts.append(_cmd_line(m, m, m + mark, m, 1.2, 0.0))
    parts.append(_cmd_line(m, m, m, m + mark, 1.2, 0.0))
    parts.append(_cmd_line(page_w - m - mark, m, page_w - m, m, 1.2, 0.0))
    parts.append(_cmd_line(page_w - m, m, page_w - m, m + mark, 1.2, 0.0))

    parts.append(_cmd_text("F2", 20, _MARGIN, 718 + dy, "FAX TRANSMISSION DIAGNOSTIC TEST SHEET", 0.0))
    meta = f"Date: {date_str}" + (f"   |   Sender: {clean_sender}" if clean_sender else "")
    parts.append(_cmd_text("F1", 10, _MARGIN, 700 + dy, meta, 0.25))
    parts.append(_cmd_text("F1", 9.5, _MARGIN, 684 + dy, "Non-sensitive test page (0.5 in corner crop marks verify edge clipping and scaling).", 0.3))
    parts.append(_cmd_line(_MARGIN, 672 + dy, page_w - _MARGIN, 672 + dy, 1.5, 0.0))

    parts.append(_cmd_text("F2", 10, _MARGIN, 648 + dy, "1. TYPOGRAPHY & LEGIBILITY LADDER", 0.0))
    ladder = [
        (18.0, "18 pt: ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789"),
        (14.0, "14 pt: The quick brown fox jumps over the lazy dog 1234567890"),
        (11.0, "11 pt: Standard clinical order text legibility check - 0O 1lI 5S 8B"),
        (9.0, "9 pt: Medication dosage, CPT/ICD codes and fax header legibility check (Fine 204x196 dpi)"),
        (7.5, "7.5 pt: Fine print legibility check - unreadable text at 7.5 pt indicates Standard (98 dpi) or poor scan contrast."),
    ]
    y = 622.0 + dy
    for sz, sample in ladder:
        parts.append(_cmd_text("F1", sz, _MARGIN, y, sample, 0.0))
        y -= sz + 11.0

    y -= 10.0
    parts.append(_cmd_text("F2", 10, _MARGIN, y, "2. RESOLUTION & SCAN-LINE ALIGNMENT BARS", 0.0))
    y -= 16.0
    h_bar_end = 285 if page_w == 612 else 277
    v_bar_start = 315 if page_w == 612 else 307
    v_bar_count = 42 if page_w == 612 else 41
    for i in range(14):
        ly = y - i * 4.5
        parts.append(_cmd_line(_MARGIN, ly, h_bar_end, ly, 1.0 if i % 2 == 0 else 0.4, 0.0))
    for i in range(v_bar_count):
        lx = v_bar_start + i * 5.6
        parts.append(_cmd_line(lx, y, lx, y - 58.5, 1.0 if i % 2 == 0 else 0.4, 0.0))

    y -= 86.0
    parts.append(_cmd_text("F2", 10, _MARGIN, y, "3. CONTRAST & DITHERING SCALE (100% BLACK TO 10% GRAY)", 0.0))
    y -= 48.0
    grays = [0.0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9]
    box_w = (page_w - _MARGIN * 2) / len(grays)
    for idx, g in enumerate(grays):
        bx = _MARGIN + idx * box_w
        parts.append(_cmd_rect(bx, y, box_w - 4, 34, stroke_gray=0.2, line_width=0.6, fill_gray=g))
        pct = round((1.0 - g) * 100)
        parts.append(_cmd_text("F1", 8.5, bx + 4, y - 12, f"{pct}%", 0.2))

    foot_y = 74.0
    parts.append(_cmd_rect(_MARGIN, foot_y, page_w - _MARGIN * 2, 92, stroke_gray=0.3, line_width=0.8, fill_gray=0.965))
    parts.append(_cmd_text("F2", 9.5, _MARGIN + 12, foot_y + 72, "HOW TO VERIFY TWO-WAY FAX TRANSMISSION (NO PHI)", 0.1))
    inst_wrap = 98 if page_w == 612 else 94
    inst = _wrap_text(
        f"Send this 1-page test sheet to a two-way loopback fax test line such as {clean_test_number} "
        "(https://faxpigeon.com/fax-test, free US toll-free utility with zero retention and a 1-page scored return report) "
        "or HP 1-888-HPFAXME (1-888-473-2963). Check that all four corner marks remain intact, lines stay sharp and "
        "your fax machine receives the return confirmation sheet. Never transmit Protected Health Information to public test lines.",
        inst_wrap,
    )
    iy = foot_y + 56.0
    for line in inst[:5]:
        parts.append(_cmd_text("F1", 8.5, _MARGIN + 12, iy, line, 0.2))
        iy -= 11.5

    return _build_single_page_pdf("".join(parts), "Fax Transmission Diagnostic Test Sheet", page_w, page_h)
