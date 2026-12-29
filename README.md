# Folio

Use Node 22 or later. Run `npm ci` and `npm run dev`. For production run `npm run build` and serve dist at the root of an HTTPS site. Run `node check.mjs` with Chromium installed at /usr/bin/chromium and the dev server on port 5173.

Open a PDF and choose its language in Term details. Double-click a word or drag across a phrase. Add a translation or notes, choose a status (N for new, 1–5 for learning, check for known, crossed eye for ignored) and save. Ignored terms have no highlight. Use Vocabulary to search, edit or export entries across languages. Sample terms are part of the Spanish vocabulary.

Files live in IndexedDB. Vocabulary and reading positions use localStorage in the same browser profile and origin. Clearing site data deletes them. Dictionary links send the term to the selected provider. Pronunciation depends on the browser's speech service. Highlighting uses the CSS Custom Highlight API. Text order, sentence detection and phrase matching depend on PDF text encoding and layout. No OCR or LUTE server is included.
