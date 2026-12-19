import base64
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest

from hipaa_fax_cover_sheet import (
    DEFAULT_HIPAA_NOTICE,
    generate_cover_sheet_pdf,
    generate_test_sheet_pdf,
)
from hipaa_fax_cover_sheet.cli import main as cli_main


class TestHipaaCoverSheet(unittest.TestCase):
    def _assert_valid_pdf(self, data: bytes) -> None:
        self.assertGreater(len(data), 500)
        text = data.decode("latin1")
        self.assertTrue(text.startswith("%PDF-1.4\n"))
        self.assertIn("/MediaBox [0 0 612 792]", text)
        self.assertIn("xref\n0 8\n", text)
        self.assertTrue(text.rstrip().endswith("%%EOF"))
        m = re.search(r"startxref\n(\d+)\n%%EOF", text)
        self.assertIsNotNone(m)
        pos = int(m.group(1))
        self.assertEqual(data[pos : pos + 4], b"xref")

    def test_cover_sheet(self) -> None:
        pdf = generate_cover_sheet_pdf(
            to_name="Medical Records (Intake)",
            to_organization="Lakeshore Clinic",
            to_fax="(312) 555-0142",
            from_name="Dr. Jordan Patel",
            from_organization="Northside Counseling PLLC",
            from_fax="(312) 555-0199",
            from_phone="(312) 555-0198",
            date="2026-12-19",
            pages=3,
            subject="Records Transfer (Ref #102)",
            notes="Attached please find the signed release.\nCall if any page is missing.",
            flags={"urgent": True, "please_reply": True},
        )
        self._assert_valid_pdf(pdf)
        raw = pdf.decode("latin1")
        self.assertIn("FACSIMILE COVER SHEET", raw)
        self.assertIn(r"Medical Records \(Intake\)", raw)
        self.assertIn("CONFIDENTIALITY NOTICE", raw)
        self.assertIn("45 CFR Parts 160 and 164", DEFAULT_HIPAA_NOTICE)

    def test_newlines_clamping_and_null_date(self) -> None:
        pdf = generate_cover_sheet_pdf(
            to_name="Line One\nLine Two",
            to_organization="A Very Long Healthcare Practice Name Exceeding Thirty Eight Characters",
            subject="Multi\nLine\nSubject",
            date=None,
            pages=12,
        )
        self._assert_valid_pdf(pdf)
        raw = pdf.decode("latin1")
        self.assertIn("(Line One Line Two) Tj", raw)
        self.assertIn("/Title (Fax Cover Sheet - Multi Line Subject)", raw)
        self.assertIn("A Very Long Healthcare Practice Nam...", raw)

    def test_test_sheet(self) -> None:
        pdf = generate_test_sheet_pdf(sender_label="Front Desk MFP", date="2026-12-19")
        self._assert_valid_pdf(pdf)
        raw = pdf.decode("latin1")
        self.assertIn("FAX TRANSMISSION DIAGNOSTIC TEST SHEET", raw)
        self.assertIn("1-877-329-3210", raw)

    def test_cli_validation_and_generation(self) -> None:
        with self.assertRaises(SystemExit) as ctx:
            cli_main(["cover", "--pages", "0"])
        self.assertEqual(ctx.exception.code, 2)

        with tempfile.TemporaryDirectory() as tmp:
            out_cover = Path(tmp) / "cover.pdf"
            self.assertEqual(
                cli_main(["cover", "--out", str(out_cover), "--to-name", "Intake", "--pages", "2", "--date", "2026-12-19"]),
                0,
            )
            self._assert_valid_pdf(out_cover.read_bytes())

    def test_python_matches_node_byte_for_byte(self) -> None:
        if shutil.which("node") is None:
            self.skipTest("node executable not available")
        root = Path(__file__).resolve().parents[2]
        py_cover = generate_cover_sheet_pdf(
            to_name="Records Department (Outpatient)",
            to_organization="Lakeshore Behavioral Health",
            to_fax="(312) 555-0142",
            from_name="Dr. Jordan Patel",
            from_organization="Northside Counseling PLLC",
            from_fax="(312) 555-0199",
            from_phone="(312) 555-0198",
            date="2026-12-19",
            pages=12,
            subject="Coordination of Care (Ref #4421)",
            notes="Enclosed please find signed release.\nPlease call if any page is unclear.",
            flags={"urgent": True, "please_reply": True},
        )
        py_test = generate_test_sheet_pdf(sender_label="Front Desk MFP", date="2026-12-19")

        node_script = (
            "import { generateCoverSheetPdf, generateTestSheetPdf } from './js/index.mjs';"
            "const c = generateCoverSheetPdf({"
            "toName:'Records Department (Outpatient)',toOrganization:'Lakeshore Behavioral Health',"
            "toFax:'(312) 555-0142',fromName:'Dr. Jordan Patel',fromOrganization:'Northside Counseling PLLC',"
            "fromFax:'(312) 555-0199',fromPhone:'(312) 555-0198',date:'2026-12-19',pages:12,"
            "subject:'Coordination of Care (Ref #4421)',"
            "notes:'Enclosed please find signed release.\\nPlease call if any page is unclear.',"
            "flags:{urgent:true,pleaseReply:true}});"
            "const t = generateTestSheetPdf({senderLabel:'Front Desk MFP',date:'2026-12-19'});"
            "process.stdout.write(JSON.stringify({c:c.toString('base64'),t:t.toString('base64')}));"
        )
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", node_script],
            cwd=root,
            capture_output=True,
            check=True,
        )
        data = json.loads(proc.stdout.decode("utf-8"))
        self.assertEqual(py_cover, base64.b64decode(data["c"]))
        self.assertEqual(py_test, base64.b64decode(data["t"]))


if __name__ == "__main__":
    unittest.main()
