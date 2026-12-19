# hipaa-fax-cover-sheet

[![CI](https://github.com/faxpigeon/hipaa-fax-cover-sheet/actions/workflows/ci.yml/badge.svg)](https://github.com/faxpigeon/hipaa-fax-cover-sheet/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A zero-dependency PDF generator (Node.js, TypeScript, Deno, Bun, Cloudflare Workers, Python, CLI and browser) for printable **HIPAA (45 CFR Parts 160 & 164)**, **42 CFR Part 2 (Substance Use Disorder)** and **Attorney-Client Legal** fax cover sheets plus **fax diagnostic test sheets**.

- **Try it live in your browser (100% client-side, zero PHI sent to any server):** https://faxpigeon.github.io/hipaa-fax-cover-sheet/
- **Paper sizes:** US Letter (`8.5 x 11 in`) and A4 (`210 x 297 mm`).
- **Zero dependencies:** Writes pure PDF 1.4 bytes directly in memory with zero external packages, zero native binaries and zero headless browser requirements.

## Visual Output Previews

| HIPAA Fax Cover Sheet (`examples/sample-hipaa-cover.pdf`) | Fax Diagnostic Test Sheet (`examples/sample-fax-test-sheet.pdf`) |
|---|---|
| [![HIPAA Fax Cover Sheet Sample](examples/sample-hipaa-cover.png)](examples/sample-hipaa-cover.pdf) | [![Fax Diagnostic Test Sheet Sample](examples/sample-fax-test-sheet.png)](examples/sample-fax-test-sheet.pdf) |

Additional sample: [42 CFR Part 2 Behavioral Health Cover Sheet (PDF)](examples/sample-part2-cover.pdf)

## Built-In Compliance Presets

- `hipaa` (default): HIPAA Privacy Rule (45 CFR Parts 160 and 164) confidentiality and wrong-number destruction notice.
- `part2`: Federal **42 CFR Part 2** prohibition-on-redisclosure notice required for federally assisted substance use disorder and behavioral health programs (42 CFR 2.32).
- `legal`: Attorney-client privilege and work product confidentiality notice for law firms and legal departments.
- Custom: Override with `--notice "..."` or `--notice-file notice.txt` (`notice` option in JS/Python).

## Features

- **Structured Cover Sheet (`cover`):** Two-column `TO` / `FROM` header, total page count, subject line, urgency checkboxes (`Urgent`, `For Review`, `Please Comment`, `Please Reply`), word-wrapped notes block and a bordered confidentiality notice box.
- **Diagnostic Test Sheet (`test-sheet`):** Single-page printable test sheet with 0.5-inch corner crop marks, a 7.5 pt to 18 pt typography legibility ladder, horizontal/vertical resolution bars (to spot Standard 98 dpi vs Fine 196 dpi) and a 10% to 100% contrast scale.
- **Universal JavaScript + Python parity:** Pure `Uint8Array` Web-standard core (`@faxpigeon/hipaa-fax-cover-sheet/browser`), Node `Buffer` wrapper, CommonJS, TypeScript types and Python package all produce **byte-for-byte identical** PDFs.
- **Pipeline-friendly CLI:** Supports `--out -` to stream raw PDF bytes directly to `stdout`.
- **Clean output:** Zero advertisements or promotional pricing printed on generated cover sheets.

## HIPAA Cover Sheet Best Practices

Under the HIPAA Privacy Rule minimum necessary standard (45 CFR 164.502(b)), a fax cover sheet should help route a misdirected transmission without exposing clinical details:

1. Include sender return contact information (name, organization, fax and voice telephone) so a mistaken recipient can report a misdial immediately.
2. State the total page count including the cover sheet so the recipient can confirm no pages were dropped.
3. Keep diagnosis codes, treatment notes, SSNs and sensitive Protected Health Information (PHI) off the cover page itself.
4. Include a clear confidentiality notice (or 42 CFR Part 2 redisclosure prohibition where applicable) instructing an unintended recipient to notify the sender and destroy all copies.

## Usage

### CLI

```bash
# Generate a US Letter HIPAA fax cover sheet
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

# Generate a 42 CFR Part 2 substance use disorder cover sheet (or A4 / legal / stdout)
npx @faxpigeon/hipaa-fax-cover-sheet cover --preset part2 --out part2-cover.pdf --pages 3
npx @faxpigeon/hipaa-fax-cover-sheet cover --preset legal --paper a4 --out - > legal-a4.pdf

# Generate a printable 1-page fax diagnostic test sheet
npx @faxpigeon/hipaa-fax-cover-sheet test-sheet --out test-sheet.pdf --sender "Front Desk MFP"
```

### Node.js / TypeScript

```js
import { writeFileSync } from "node:fs";
import { generateCoverSheetPdf, generateTestSheetPdf } from "@faxpigeon/hipaa-fax-cover-sheet";

const coverPdf = generateCoverSheetPdf({
  preset: "hipaa", // "hipaa" | "part2" | "legal"
  paper: "letter", // "letter" | "a4"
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

### Browser / Edge Runtimes (Deno, Bun, Cloudflare Workers)

```js
import { generateCoverSheetBytes } from "@faxpigeon/hipaa-fax-cover-sheet/browser";

const bytes = generateCoverSheetBytes({ preset: "part2", toName: "Intake", pages: 2 });
const blob = new Blob([bytes], { type: "application/pdf" });
```

### Python

```python
from pathlib import Path
from hipaa_fax_cover_sheet import generate_cover_sheet_pdf, generate_test_sheet_pdf

cover = generate_cover_sheet_pdf(
    preset="part2",  # "hipaa" | "part2" | "legal"
    paper="letter",  # "letter" | "a4"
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

## Verify Your Fax Line End-to-End

To test whether your physical fax machine, ATA or online fax gateway sends and receives cleanly, fax `test-sheet.pdf` (never real patient records) to a two-way loopback test line:

- **Fax Pigeon Free Fax Test Line:** `1-877-329-3210` (`1-877-FAX-3210`, https://faxpigeon.com/fax-test): free US toll-free utility with no account, nothing saved or displayed publicly and a 1-page scored diagnostic report faxed back in about a minute.
- **HP Fax Test Service:** `1-888-473-2963` (`1-888-HPFAXME`).

## Running Tests

```bash
npm test
PYTHONPATH=python python3 -m unittest discover -s python/tests -v
```

## Related Open-Source Tools

- [faxpigeon/t30-fax-codes](https://github.com/faxpigeon/t30-fax-codes): ITU-T T.30 signal, SIP error, T.30 timer and T.38 SDP reference library and log analyzer CLI.
- [faxpigeon/hipaa-fax-pricing-dataset](https://github.com/faxpigeon/hipaa-fax-pricing-dataset): Source-verified CC-BY-4.0 dataset comparing US HIPAA online fax pricing and BAA eligibility.

## License and Citation

Licensed under the [MIT License](LICENSE). See [CITATION.cff](CITATION.cff), [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

---

Maintained by [Fax Pigeon](https://faxpigeon.com). Cover sheets generated by this library contain zero vendor branding or promotional links.
