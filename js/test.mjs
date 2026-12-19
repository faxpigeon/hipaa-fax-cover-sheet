import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  generateCoverSheetPdf,
  generateTestSheetPdf,
  generateCoverSheetBytes,
  generateTestSheetBytes,
  DEFAULT_HIPAA_NOTICE,
  NOTICE_PRESETS,
} from './index.mjs';

const require = createRequire(import.meta.url);
const cjs = require('./index.cjs');
const CLI_PATH = join(dirname(fileURLToPath(import.meta.url)), 'cli.mjs');

function assertValidPdf(buf, expectedBox = '[0 0 612 792]') {
  assert.ok(buf instanceof Uint8Array && buf.length > 500);
  const text = Buffer.from(buf).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4\n'), 'must start with PDF 1.4 header');
  assert.ok(text.includes(`/MediaBox ${expectedBox}`), `must match MediaBox ${expectedBox}`);
  assert.ok(text.includes('xref\n0 8\n'), 'must include valid xref table');
  assert.ok(text.trimEnd().endsWith('%%EOF'), 'must end with %%EOF');
  const m = text.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(m, 'must have startxref byte offset');
  const xrefPos = Number(m[1]);
  assert.equal(Buffer.from(buf).subarray(xrefPos, xrefPos + 4).toString('ascii'), 'xref');
}

test('generates valid HIPAA, 42 CFR Part 2 and legal cover sheets on Letter and A4', () => {
  const hipaa = generateCoverSheetPdf({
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
  assertValidPdf(hipaa, '[0 0 612 792]');
  const raw = hipaa.toString('latin1');
  assert.ok(raw.includes('FACSIMILE COVER SHEET'));
  assert.ok(raw.includes('Records Department \\(Outpatient\\)'));
  assert.ok(raw.includes('CONFIDENTIALITY NOTICE'));
  assert.ok(DEFAULT_HIPAA_NOTICE.includes('45 CFR Parts 160 and 164'));

  const part2 = generateCoverSheetBytes({ preset: 'part2', date: '2026-12-19', pages: 3 });
  assertValidPdf(part2, '[0 0 612 792]');
  const part2Raw = Buffer.from(part2).toString('latin1');
  assert.ok(part2Raw.includes('42 CFR 2.32'));
  assert.ok(part2Raw.includes('42 CFR 2.31'));

  const legalA4 = generateCoverSheetPdf({ preset: 'legal', paper: 'a4', date: '2026-12-19', pages: 2 });
  assertValidPdf(legalA4, '[0 0 595 842]');
  assert.ok(legalA4.toString('latin1').includes('attorney-client privilege'));
  assert.deepEqual(Object.keys(NOTICE_PRESETS).sort(), ['hipaa', 'legal', 'part2']);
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

  const testPdf = generateTestSheetPdf({ senderLabel: 'Desk\nLine 2', date: null, paper: 'a4' });
  assertValidPdf(testPdf, '[0 0 595 842]');
  const testRaw = testPdf.toString('latin1');
  assert.ok(!testRaw.includes('Date: null'));
  assert.ok(testRaw.includes('Sender: Desk Line 2'));
});

test('CJS build produces byte-identical PDFs to ESM and Web-standard core', () => {
  const coverOpts = {
    preset: 'part2',
    paper: 'a4',
    toName: 'Intake',
    fromName: 'Clinic',
    date: '2026-12-19',
    pages: 2,
    notes: 'Paragraph 1\n\nLongTokenWithoutSpaces1234567890123456789012345678901234567890123456789012345678901234567890 tail',
  };
  assert.deepEqual(generateCoverSheetPdf(coverOpts), cjs.generateCoverSheetPdf(coverOpts));
  assert.deepEqual(Buffer.from(generateCoverSheetBytes(coverOpts)), cjs.generateCoverSheetPdf(coverOpts));

  const testOpts = { senderLabel: 'Clinic Front Desk', date: '2026-12-19', paper: 'letter' };
  assert.deepEqual(generateTestSheetPdf(testOpts), cjs.generateTestSheetPdf(testOpts));
  assert.deepEqual(Buffer.from(generateTestSheetBytes(testOpts)), cjs.generateTestSheetPdf(testOpts));
});

test('CLI enforces subcommands, validates flags, supports --preset/--paper/--notice-file and --out -', () => {
  assert.equal(spawnSync(process.execPath, [CLI_PATH], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [CLI_PATH, 'unknown'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [CLI_PATH, 'cover', '--pages=0'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [CLI_PATH, 'cover', '--preset=bad'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [CLI_PATH, 'cover', '--paper=b5'], { encoding: 'utf8' }).status, 2);

  const stdoutPdf = execFileSync(process.execPath, [
    CLI_PATH,
    'cover',
    '--preset=part2',
    '--paper=a4',
    '--date=2026-12-19',
    '--out=-',
  ]);
  assertValidPdf(stdoutPdf, '[0 0 595 842]');

  const dir = mkdtempSync(join(tmpdir(), 'hipaa-cover-cli-'));
  try {
    const noticeFile = join(dir, 'custom.txt');
    const outCover = join(dir, 'cover.pdf');
    writeFileSync(noticeFile, 'CUSTOM CLINIC NOTICE: Call 555-0100 if received in error.');
    execFileSync(process.execPath, [
      CLI_PATH,
      'cover',
      `--out=${outCover}`,
      `--notice-file=${noticeFile}`,
      '--date=2026-12-19',
    ]);
    const buf = readFileSync(outCover);
    assertValidPdf(buf);
    assert.ok(buf.toString('latin1').includes('CUSTOM CLINIC NOTICE'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
