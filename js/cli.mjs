#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { generateCoverSheetPdf, generateTestSheetPdf } from './index.mjs';

const USAGE = `Usage:
  hipaa-fax-cover cover [--out cover.pdf] [--to-name "..."] [--to-org "..."] [--to-fax "..."]
                        [--to-phone "..."] [--from-name "..."] [--from-org "..."] [--from-fax "..."]
                        [--from-phone "..."] [--subject "..."] [--notes "..."] [--pages 3]
                        [--date YYYY-MM-DD] [--urgent] [--for-review] [--please-comment] [--please-reply]

  hipaa-fax-cover test-sheet [--out test-sheet.pdf] [--sender "..."] [--test-number "..."] [--date YYYY-MM-DD]
`;

const COMMON_OPTIONS = {
  help: { type: 'boolean', short: 'h' },
  out: { type: 'string' },
  date: { type: 'string' },
};

const COVER_OPTIONS = {
  ...COMMON_OPTIONS,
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

let pdf;
if (mode === 'test-sheet') {
  pdf = generateTestSheetPdf({
    senderLabel: values.sender || '',
    testNumber: values['test-number'] || undefined,
    date: values.date ?? undefined,
  });
} else {
  let pages = 1;
  if (values.pages !== undefined) {
    if (!/^[1-9]\d*$/.test(values.pages)) {
      fail(`Invalid --pages value "${values.pages}". Must be a positive integer.`);
    }
    pages = Number(values.pages);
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
    flags: {
      urgent: Boolean(values.urgent),
      forReview: Boolean(values['for-review']),
      pleaseComment: Boolean(values['please-comment']),
      pleaseReply: Boolean(values['please-reply']),
    },
  });
}

const outPath = values.out || (mode === 'test-sheet' ? 'fax-test-sheet.pdf' : 'hipaa-fax-cover.pdf');
writeFileSync(outPath, pdf);
console.log(`Wrote ${outPath} (${pdf.length} bytes)`);
