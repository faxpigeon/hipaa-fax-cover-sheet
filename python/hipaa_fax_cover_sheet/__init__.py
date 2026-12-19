"""Zero-dependency HIPAA, 42 CFR Part 2 and legal fax cover sheet plus diagnostic test sheet PDF generator."""

from .pdf import (
    DEFAULT_HIPAA_NOTICE,
    LEGAL_NOTICE,
    NOTICE_PRESETS,
    PART2_NOTICE,
    generate_cover_sheet_pdf,
    generate_test_sheet_pdf,
)

__all__ = [
    "DEFAULT_HIPAA_NOTICE",
    "PART2_NOTICE",
    "LEGAL_NOTICE",
    "NOTICE_PRESETS",
    "generate_cover_sheet_pdf",
    "generate_test_sheet_pdf",
]
