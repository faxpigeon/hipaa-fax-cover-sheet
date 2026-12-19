"""Command-line entry point for hipaa-fax-cover-sheet."""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
from typing import List, Optional

from .pdf import generate_cover_sheet_pdf, generate_test_sheet_pdf


def _positive_int(raw: str) -> int:
    try:
        val = int(raw)
    except ValueError as exc:
        raise argparse.ArgumentTypeError(f'Invalid --pages value "{raw}". Must be a positive integer.') from exc
    if val < 1:
        raise argparse.ArgumentTypeError(f'Invalid --pages value "{raw}". Must be a positive integer.')
    return val


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        prog="hipaa-fax-cover",
        description="Generate a zero-dependency HIPAA, 42 CFR Part 2 or legal fax cover sheet or fax diagnostic test sheet PDF.",
    )
    sub = parser.add_subparsers(dest="mode", required=True)

    p_cover = sub.add_parser("cover", help="Generate a HIPAA, 42 CFR Part 2 or legal fax cover sheet PDF")
    p_cover.add_argument("--out", default="hipaa-fax-cover.pdf", help="Output path, or '-' for stdout")
    p_cover.add_argument("--preset", choices=["hipaa", "part2", "legal"], default="hipaa")
    p_cover.add_argument("--paper", choices=["letter", "a4"], default="letter")
    p_cover.add_argument("--to-name", default="")
    p_cover.add_argument("--to-org", default="")
    p_cover.add_argument("--to-fax", default="")
    p_cover.add_argument("--to-phone", default="")
    p_cover.add_argument("--from-name", default="")
    p_cover.add_argument("--from-org", default="")
    p_cover.add_argument("--from-fax", default="")
    p_cover.add_argument("--from-phone", default="")
    p_cover.add_argument("--subject", default="")
    p_cover.add_argument("--notes", default="")
    p_cover.add_argument("--notice", default=None)
    p_cover.add_argument("--notice-file", default=None)
    p_cover.add_argument("--pages", type=_positive_int, default=1)
    p_cover.add_argument("--date", default=None)
    p_cover.add_argument("--urgent", action="store_true")
    p_cover.add_argument("--for-review", action="store_true")
    p_cover.add_argument("--please-comment", action="store_true")
    p_cover.add_argument("--please-reply", action="store_true")

    p_test = sub.add_parser("test-sheet", help="Generate a printable fax diagnostic test sheet PDF")
    p_test.add_argument("--out", default="fax-test-sheet.pdf", help="Output path, or '-' for stdout")
    p_test.add_argument("--paper", choices=["letter", "a4"], default="letter")
    p_test.add_argument("--sender", default="")
    p_test.add_argument("--test-number", default="1-877-329-3210")
    p_test.add_argument("--date", default=None)

    args = parser.parse_args(argv)
    if args.mode == "test-sheet":
        pdf = generate_test_sheet_pdf(
            sender_label=args.sender,
            test_number=args.test_number,
            date=args.date,
            paper=args.paper,
        )
    else:
        notice_text = args.notice
        if args.notice_file:
            notice_text = Path(args.notice_file).read_text(encoding="utf-8")
        pdf = generate_cover_sheet_pdf(
            to_name=args.to_name,
            to_organization=args.to_org,
            to_fax=args.to_fax,
            to_phone=args.to_phone,
            from_name=args.from_name,
            from_organization=args.from_org,
            from_fax=args.from_fax,
            from_phone=args.from_phone,
            subject=args.subject,
            notes=args.notes,
            pages=args.pages,
            date=args.date,
            preset=args.preset,
            paper=args.paper,
            notice=notice_text,
            flags={
                "urgent": args.urgent,
                "for_review": args.for_review,
                "please_comment": args.please_comment,
                "please_reply": args.please_reply,
            },
        )
    if args.out == "-":
        sys.stdout.buffer.write(pdf)
        sys.stdout.buffer.flush()
    else:
        out = Path(args.out)
        out.write_bytes(pdf)
        print(f"Wrote {out} ({len(pdf)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
