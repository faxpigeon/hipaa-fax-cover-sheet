# Contributing

Pull requests that keep both the JavaScript (`js/core.mjs`, `js/index.cjs`) and Python (`python/hipaa_fax_cover_sheet/pdf.py`) implementations zero-dependency and byte-for-byte identical are welcome.

## Development Workflow

1. Keep `js/core.mjs`, `docs/core.mjs`, `js/index.cjs` and `python/hipaa_fax_cover_sheet/pdf.py` aligned.
2. Sync the browser demo copy after editing `js/core.mjs`:
   ```bash
   cp js/core.mjs docs/core.mjs
   ```
3. Run both test suites (which assert Node-vs-Python byte parity):
   ```bash
   npm test
   PYTHONPATH=python python3 -m unittest discover -s python/tests -v
   ```
