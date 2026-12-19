import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { generateCoverSheetPdf, generateTestSheetPdf, DEFAULT_HIPAA_NOTICE } from './index.mjs';

const require = createRequire(import.meta.url);
const cjs = require('./index.cjs');
const CLI_PATH = join(dirname(fileURLToPath(import.meta.url)), 'cli.mjs');

function assertValidPdf(buf) {
  assert.ok(Buffer.isBuffer(buf) && buf.length > 500);
  const text = buf.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4\n'), 'must start with PDF 1.4 header');
  assert.ok(text.includes('/MediaBox [0 0 612 792]'), 'must be US Letter');
  assert.ok(text.includes('xref\n0 8\n'), 'must include valid xref table');
  assert.ok(text.trimEnd().endsWith('%%EOF'), 'must end with %%EOF');
  const m = text.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(m, 'must have startxref byte offset');
  const xrefPos = Number(m[1]);
  assert.equal(buf.subarray(xrefPos, xrefPos + 4).toString('ascii'), 'xref', 'startxref offset must point to xref');
}

test('generates valid HIPAA cover sheet PDF with escaped special characters', () => {
  const pdf = generateCoverSheetPdf({
    toName: 'Records Department (Outpatient)',
    toOrganization: 'Lakeshore Behavioral Health',
    toFax: '(312) 555-0142',
    fromName: 'Dr. Jordan Patel',
    fromOrganization: 'Northside Counseling PLLC',
    fromFax: '(312) 555-0199',
    fromPhone: '(312) 555-0198',
    date: '2026-12-19',
    pages: 4,
    subject: 'Coordination of Care (Ref #4421)',
    notes: 'Enclosed please find signed release and requested records.\nPlease call if any page is unclear.',
    flags: { urgent: true, pleaseReply: true },
  });
  assertValidPdf(pdf);
  const raw = pdf.toString('latin1');
  assert.ok(raw.includes('FACSIMILE COVER SHEET'));
  assert.ok(raw.includes('Records Department \\(Outpatient\\)'));
  assert.ok(raw.includes('CONFIDENTIALITY NOTICE'));
  assert.ok(DEFAULT_HIPAA_NOTICE.includes('45 CFR Parts 160 and 164'));
});

test('collapses newlines in single-line fields, clamps overflow and handles null date safely', () => {
  const pdf = generateCoverSheetPdf({
    toName: 'Line One\nLine Two',
    toOrganization: 'A Very Long Healthcare Practice Name Exceeding Thirty Eight Characters',
    subject: 'Multi\nLine\nSubject',
    date: null,
    pages: 12,
  });
  assertValidPdf(pdf);
  const raw = pdf.toString('latin1');
  assert.ok(raw.includes('(Line One Line Two) Tj'));
  assert.ok(raw.includes('/Title (Fax Cover Sheet - Multi Line Subject)'));
  assert.ok(!raw.includes('(null)'));
  assert.ok(raw.includes('A Very Long Healthcare Practice Nam...'));

  const testPdf = generateTestSheetPdf({ senderLabel: 'Desk\nLine 2', date: null });
  assertValidPdf(testPdf);
  const testRaw = testPdf.toString('latin1');
  assert.ok(!testRaw.includes('Date: null'));
  assert.ok(testRaw.includes('Sender: Desk Line 2'));
});

test('generates valid printable fax diagnostic test sheet PDF', () => {
  const pdf = generateTestSheetPdf({ senderLabel: 'Clinic Front Desk', date: '2026-12-19' });
  assertValidPdf(pdf);
  const raw = pdf.toString('latin1');
  assert.ok(raw.includes('FAX TRANSMISSION DIAGNOSTIC TEST SHEET'));
  assert.ok(raw.includes('1-877-329-3210'));
});

test('CJS build produces byte-identical PDF to ESM build', () => {
  const coverOpts = {
    toName: 'Intake',
    fromName: 'Clinic',
    date: '2026-12-19',
    pages: 2,
    notes: 'Paragraph 1\n\nLongTokenWithoutSpaces1234567890123456789012345678901234567890123456789012345678901234567890 tail',
  };
  assert.deepEqual(generateCoverSheetPdf(coverOpts), cjs.generateCoverSheetPdf(coverOpts));

  const testOpts = { senderLabel: 'Clinic Front Desk', date: '2026-12-19' };
  assert.deepEqual(generateTestSheetPdf(testOpts), cjs.generateTestSheetPdf(testOpts));
});

test('CLI enforces subcommands, validates --pages and supports --key=value flags', () => {
  const empty = spawnSync(process.execPath, [CLI_PATH], { encoding: 'utf8' });
  assert.equal(empty.status, 2);

  const badMode = spawnSync(process.execPath, [CLI_PATH, 'unknown'], { encoding: 'utf8' });
  assert.equal(badMode.status, 2);

  const badPages = spawnSync(process.execPath, [CLI_PATH, 'cover', '--pages=0'], { encoding: 'utf8' });
  assert.equal(badPages.status, 2);

  const badFlag = spawnSync(process.execPath, [CLI_PATH, 'cover', '--nope=1'], { encoding: 'utf8' });
  assert.equal(badFlag.status, 2);

  const help = execFileSync(process.execPath, [CLI_PATH, '--help'], { encoding: 'utf8' });
  assert.ok(help.includes('--to-phone'));

  const dir = mkdtempSync(join(tmpdir(), 'hipaa-cover-cli-'));
  try {
    const outCover = join(dir, 'cover.pdf');
    const outTest = join(dir, 'test.pdf');
    execFileSync(process.execPath, [
      CLI_PATH,
      'cover',
      `--out=${outCover}`,
      '--to-name=Intake Desk',
      '--to-phone=(312) 555-0100',
      '--pages=3',
      '--date=2026-12-19',
      '--urgent',
    ]);
    assertValidPdf(readFileSync(outCover));

    execFileSync(process.execPath, [
      CLI_PATH,
      'test-sheet',
      `--out=${outTest}`,
      '--sender=Front Desk',
      '--date=2026-12-19',
    ]);
    assertValidPdf(readFileSync(outTest));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
