#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { generateCoverSheetPdf, generateTestSheetPdf, NOTICE_PRESETS } from './index.mjs';

const USAGE = `Usage:
  hipaa-fax-cover cover [--out cover.pdf|-] [--preset hipaa|part2|legal] [--paper letter|a4]
                        [--to-name "..."] [--to-org "..."] [--to-fax "..."] [--to-phone "..."]
                        [--from-name "..."] [--from-org "..."] [--from-fax "..."] [--from-phone "..."]
                        [--subject "..."] [--notes "..."] [--notice "..."] [--notice-file path.txt]
                        [--pages 3] [--date YYYY-MM-DD]
                        [--urgent] [--for-review] [--please-comment] [--please-reply]

  hipaa-fax-cover test-sheet [--out test-sheet.pdf|-] [--paper letter|a4] [--sender "..."]
                             [--test-number "..."] [--date YYYY-MM-DD]
`;

const COMMON_OPTIONS = {
  help: { type: 'boolean', short: 'h' },
  out: { type: 'string' },
  date: { type: 'string' },
  paper: { type: 'string' },
};

const COVER_OPTIONS = {
  ...COMMON_OPTIONS,
  preset: { type: 'string' },
  'to-name': { type: 'string' },
  'to-org': { type: 'string' },
  'to-fax': { type: 'string' },
  'to-phone': { type: 'string' },
  'from-name': { type: 'string' },
  'from-org': { type: 'string' },
  'from-fax': { type: 'string' },
  'from-phone': { type: 'string' },
  subject: { type: 'string' },
  notes: { type: 'string' },
  notice: { type: 'string' },
  'notice-file': { type: 'string' },
  pages: { type: 'string' },
  urgent: { type: 'boolean' },
  'for-review': { type: 'boolean' },
  'please-comment': { type: 'boolean' },
  'please-reply': { type: 'boolean' },
};

const TEST_SHEET_OPTIONS = {
  ...COMMON_OPTIONS,
  sender: { type: 'string' },
  'test-number': { type: 'string' },
};

function fail(message) {
  console.error(`Error: ${message}\n\n${USAGE}`);
  process.exit(2);
}

const rawArgv = process.argv.slice(2);
if (rawArgv.length === 0) {
  fail('Missing subcommand. Expected "cover" or "test-sheet".');
}
if (rawArgv[0] === '-h' || rawArgv[0] === '--help') {
  console.log(USAGE);
  process.exit(0);
}

const mode = rawArgv[0];
if (mode !== 'cover' && mode !== 'test-sheet') {
  fail(`Unknown subcommand "${mode}". Expected "cover" or "test-sheet".`);
}

let parsed;
try {
  parsed = parseArgs({
    args: rawArgv.slice(1),
    options: mode === 'cover' ? COVER_OPTIONS : TEST_SHEET_OPTIONS,
    strict: true,
    allowPositionals: false,
  });
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}

const values = parsed.values;
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const paper = (values.paper || 'letter').toLowerCase();
if (paper !== 'letter' && paper !== 'a4') {
  fail(`Invalid --paper value "${values.paper}". Expected "letter" or "a4".`);
}

let pdf;
if (mode === 'test-sheet') {
  pdf = generateTestSheetPdf({
    senderLabel: values.sender || '',
    testNumber: values['test-number'] || undefined,
    date: values.date ?? undefined,
    paper,
  });
} else {
  const preset = (values.preset || 'hipaa').toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(NOTICE_PRESETS, preset)) {
    fail(`Invalid --preset value "${values.preset}". Expected "hipaa", "part2" or "legal".`);
  }
  let pages = 1;
  if (values.pages !== undefined) {
    if (!/^[1-9]\d*$/.test(values.pages)) {
      fail(`Invalid --pages value "${values.pages}". Must be a positive integer.`);
    }
    pages = Number(values.pages);
  }
  let noticeText = values.notice;
  if (values['notice-file']) {
    noticeText = readFileSync(values['notice-file'], 'utf8');
  }
  pdf = generateCoverSheetPdf({
    toName: values['to-name'] || '',
    toOrganization: values['to-org'] || '',
    toFax: values['to-fax'] || '',
    toPhone: values['to-phone'] || '',
    fromName: values['from-name'] || '',
    fromOrganization: values['from-org'] || '',
    fromFax: values['from-fax'] || '',
    fromPhone: values['from-phone'] || '',
    subject: values.subject || '',
    notes: values.notes || '',
    pages,
    date: values.date ?? undefined,
    preset,
    paper,
    notice: noticeText || undefined,
    flags: {
      urgent: Boolean(values.urgent),
      forReview: Boolean(values['for-review']),
      pleaseComment: Boolean(values['please-comment']),
      pleaseReply: Boolean(values['please-reply']),
    },
  });
}

const outPath = values.out || (mode === 'test-sheet' ? 'fax-test-sheet.pdf' : 'hipaa-fax-cover.pdf');
if (outPath === '-') {
  process.stdout.write(pdf);
} else {
  writeFileSync(outPath, pdf);
  console.log(`Wrote ${outPath} (${pdf.length} bytes)`);
}
