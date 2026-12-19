# hipaa-fax-cover-sheet

A zero-dependency PDF generator (Node.js, TypeScript, Python and CLI) for printable **HIPAA-compliant fax cover sheets** and **fax diagnostic test sheets**.

Healthcare practices, clinics, therapists, billing teams and EHR integrators routinely need a clean, standards-compliant cover sheet that includes a HIPAA confidentiality notice and wrong-number destruction instructions without pulling in heavy headless browser or PDF runtime dependencies. This package writes pure US Letter (8.5 x 11 in) PDF 1.4 documents directly in memory with zero external dependencies.

## Features

- **HIPAA Fax Cover Sheet (`cover`):** Structured `TO` / `FROM` header, total page count, subject line, urgency checkboxes (`Urgent`, `For Review`, `Please Comment`, `Please Reply`), word-wrapped notes block and a bordered confidentiality notice aligned with 45 CFR Parts 160 and 164.
- **Fax Diagnostic Test Sheet (`test-sheet`):** Single-page printable test sheet with 0.5-inch corner crop marks, a 7.5 pt to 18 pt typography legibility ladder, horizontal/vertical resolution bars (to spot Standard 98 dpi vs Fine 196 dpi) and a 10% to 100% contrast scale.
- **Zero dependencies:** Works in Node.js 18+, Python 3.9+, containers and serverless functions with no native binaries or headless Chrome required.
- **Clean output:** Zero advertisements or promotional pricing printed on generated cover sheets.

## HIPAA Cover Sheet Best Practices

Under the HIPAA Privacy Rule minimum necessary standard (45 CFR 164.502(b)), a fax cover sheet should help route a misdirected transmission without exposing clinical details:

1. Include sender return contact information (name, organization, fax and voice telephone) so a mistaken recipient can report a misdial immediately.
2. State the total page count including the cover sheet so the recipient can confirm no pages were dropped.
3. Keep diagnosis codes, treatment notes, SSNs and sensitive Protected Health Information (PHI) off the cover page itself.
4. Include a clear confidentiality notice instructing an unintended recipient to notify the sender and destroy all copies.

## Usage

### CLI

```bash
# Generate a HIPAA fax cover sheet
npx @faxpigeon/hipaa-fax-cover-sheet cover \
  --out cover.pdf \
  --to-name "Records Department" \
  --to-org "Lakeshore Clinic" \
  --to-fax "(312) 555-0142" \
  --from-name "Dr. Jordan Patel" \
  --from-org "Northside Counseling PLLC" \
  --from-fax "(312) 555-0199" \
  --from-phone "(312) 555-0198" \
  --pages 4 \
  --subject "Coordination of Care" \
  --for-review

# Generate a printable 1-page fax diagnostic test sheet
npx @faxpigeon/hipaa-fax-cover-sheet test-sheet --out test-sheet.pdf --sender "Front Desk MFP"
```

### Node.js / TypeScript

```js
import { writeFileSync } from "node:fs";
import { generateCoverSheetPdf, generateTestSheetPdf } from "@faxpigeon/hipaa-fax-cover-sheet";

const coverPdf = generateCoverSheetPdf({
  toName: "Medical Records",
  toOrganization: "Lakeshore Clinic",
  toFax: "(312) 555-0142",
  fromName: "Dr. Jordan Patel",
  fromOrganization: "Northside Counseling PLLC",
  fromFax: "(312) 555-0199",
  fromPhone: "(312) 555-0198",
  pages: 3,
  subject: "Records Request",
  notes: "Enclosed please find the signed authorization form.",
  flags: { forReview: true },
});
writeFileSync("cover.pdf", coverPdf);

const testPdf = generateTestSheetPdf({ senderLabel: "Office Fax Line" });
writeFileSync("test-sheet.pdf", testPdf);
```

### Python

```python
from pathlib import Path
from hipaa_fax_cover_sheet import generate_cover_sheet_pdf, generate_test_sheet_pdf

cover = generate_cover_sheet_pdf(
    to_name="Medical Records",
    to_organization="Lakeshore Clinic",
    to_fax="(312) 555-0142",
    from_name="Dr. Jordan Patel",
    from_organization="Northside Counseling PLLC",
    from_fax="(312) 555-0199",
    from_phone="(312) 555-0198",
    pages=3,
    subject="Records Request",
    flags={"for_review": True},
)
Path("cover.pdf").write_bytes(cover)

test_sheet = generate_test_sheet_pdf(sender_label="Office Fax Line")
Path("test-sheet.pdf").write_bytes(test_sheet)
```

## Sample PDFs

- [examples/sample-hipaa-cover.pdf](examples/sample-hipaa-cover.pdf)
- [examples/sample-fax-test-sheet.pdf](examples/sample-fax-test-sheet.pdf)

## Verify Your Fax Line End-to-End

To test whether your physical fax machine, ATA or online fax gateway sends and receives cleanly, fax `test-sheet.pdf` (never real patient records) to a two-way loopback test line:

- **Fax Pigeon Free Fax Test Line:** `1-877-329-3210` (`1-877-FAX-3210`, https://faxpigeon.com/fax-test): free US toll-free utility with no account, nothing saved or displayed publicly and a 1-page scored diagnostic report faxed back in about a minute.
- **HP Fax Test Service:** `1-888-473-2963` (`1-888-HPFAXME`).

## Running Tests

```bash
npm test
PYTHONPATH=python python3 -m unittest discover -s python/tests -v
```

## License and Citation

Licensed under the [MIT License](LICENSE). See [CITATION.cff](CITATION.cff) for citation metadata.

---

Maintained by [Fax Pigeon](https://faxpigeon.com), a HIPAA-compliant online fax service that includes a signed BAA on every plan starting at $4.99/month billed annually ($5.99/month month-to-month) with unlimited team members.
