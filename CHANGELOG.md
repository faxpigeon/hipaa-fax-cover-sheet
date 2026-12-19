# Changelog

## 1.1.0 (2026-12-19)

- Added built-in compliance presets (`hipaa`, `part2` for 42 CFR Part 2 substance use disorder records and `legal` for attorney-client privilege) plus `--preset`, `--notice` and `--notice-file`.
- Added A4 paper support (`--paper a4`, 595 x 842 pt) alongside US Letter (`--paper letter`, 612 x 792 pt).
- Added `--out -` stdout streaming support in both Node.js and Python CLIs.
- Extracted pure Web-standard `Uint8Array` core (`js/core.mjs` and `./browser` export) for browsers, Deno, Bun and edge runtimes while preserving byte-for-byte parity across Node ESM, Node CJS and Python.
- Added 100% client-side browser PDF generator (`docs/index.html`) for GitHub Pages and inline sample PNG previews in `README.md`.

## 1.0.0 (2026-12-19)

- Initial public release with zero-dependency US Letter HIPAA fax cover sheet and printable fax diagnostic test sheet PDF generation in Node.js, TypeScript, Python and CLI.
