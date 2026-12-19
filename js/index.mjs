import {
  DEFAULT_HIPAA_NOTICE,
  PART2_NOTICE,
  LEGAL_NOTICE,
  NOTICE_PRESETS,
  generateCoverSheetBytes,
  generateTestSheetBytes,
} from './core.mjs';

export {
  DEFAULT_HIPAA_NOTICE,
  PART2_NOTICE,
  LEGAL_NOTICE,
  NOTICE_PRESETS,
  generateCoverSheetBytes,
  generateTestSheetBytes,
};

/**
 * Generates a US Letter or A4 HIPAA / 42 CFR Part 2 / legal fax cover sheet PDF Buffer.
 */
export function generateCoverSheetPdf(options = {}) {
  return Buffer.from(generateCoverSheetBytes(options));
}

/**
 * Generates a 1-page printable fax diagnostic test sheet PDF Buffer.
 */
export function generateTestSheetPdf(options = {}) {
  return Buffer.from(generateTestSheetBytes(options));
}
