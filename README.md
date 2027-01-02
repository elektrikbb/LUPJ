# Folio

Use Node 22 or later. Run `npm ci` and `npm run dev`. For production run `npm run build` and serve dist at the root of an HTTPS site. Run `node check.mjs` with Chromium installed at /usr/bin/chromium and the dev server on port 5173.

Open a PDF and choose its language in Term details. Click a word or drag across a phrase. Add a translation or notes, choose a status (N for new, 1–5 for learning, check for known, crossed eye for ignored) and save. Ignored terms have no highlight. Use Vocabulary to search, edit or export entries across languages. Sample terms are part of the Spanish vocabulary.

PDFs, vocabulary, library metadata and reading positions live in IndexedDB in the same browser profile and origin. The app migrates earlier Folio localStorage records on that origin. Browser permission for persistent storage is requested on import or term save and may be denied. Keep copies of PDFs and export vocabulary regularly. Clearing site data deletes them. Dictionary links send the term to the selected provider. Pronunciation depends on the browser's speech service. Highlighting uses the CSS Custom Highlight API. Text order, sentence detection and phrase matching depend on PDF text encoding and layout. No OCR or LUTE server is included.

German Auto lookup sends your selection to the active provider. Choose dict.cc (default, up to five words and 80 characters) or Google Translate (German to English). Your choice is saved in IndexedDB. Google uses an unofficial endpoint that may be rate-limited or unavailable. Use translation copies a result into the editor. Save to keep it. Uncheck Auto lookup to stop requests.

Saved terms are painted above the scanned image using browser text range coordinates. OCR alignment and accuracy depend on the embedded text layer. Image-only pages still need OCR.

Click any blue word to open its entry. New words appear in blue without being added to your saved vocabulary. Ctrl-click (⌘-click on Mac) to append words in click order, separated by spaces. A plain click starts over. Drag to study phrases. The dict.cc shortcut beside the language menu follows the selected term in every language.

Push tested changes to elektrikbb/LUPJ main for automatic GitHub Pages deployment. Leave the private Folio site unchanged.

Hover over a saved word for its translation and notes. Ctrl-right-click anywhere on a PDF, including image-only pages, to place a vocabulary point. Enter a word and choose its language (German by default). Adding the point switches the document to that language. Points belong to a document, page and language. Click a point to study it or Ctrl-right-click it to rename or remove it without deleting vocabulary. The reader stores point locations in IndexedDB. Vocabulary JSON exports do not include locations.

## Word families, book totals and bookmarks

Type or select a root in the separate Root / base form field and save the inflected word. For example, link *ging* and *geht* to *gehen*. Hover over *gehen* to see its forms even before defining it. Click a related form in the editor to open its entry. Links are manual and language-specific. Existing notes remain untouched.

The footer and Library count distinct case-insensitive word forms across the PDF's available text and OCR layers. Labels in the book's active language also count, each as one term. A word is defined when it has a nonblank saved translation. Inflections count independently. Defining a phrase does not define its component words. Counts use a local IndexedDB cache and may reflect OCR errors.

Use the bookmark icon below the PDF to toggle a bookmark. Open Bookmarks to name, revisit or remove saved pages. Bookmarks are local to each book and browser, separate from the last page read.

## Joining split words

Click the first fragment, then Ctrl-click (⌘-click on Mac) the following fragments in PDF reading order on the same page. In **Join fragments**, choose Space, Hyphen or No space for each boundary. The dictionary uses the new spelling immediately. **Save term** stores the combined vocabulary entry and links the selected positions in this book, page and language. Both pieces retain their printed positions and share the entry's hover text and learning color. A single word elsewhere with the full combined spelling uses the same vocabulary entry. The individual fragments elsewhere retain their own entries.

Click a linked fragment and choose **Separate on this page** to remove the link without deleting vocabulary. Discontinuous selections still use normal Ctrl-click concatenation. The book inventory includes joined entries alongside the distinct forms extracted from the PDF. Run `node join-check.mjs` against the dev server to test split-word behavior.

In German mode, expand Word type · Wortart and check any applicable word classes and optional subtypes, then save the term. Classifications are manual and independent of roots and notes. They appear on hover, in vocabulary search and in JSON exports.

## Find in PDF

Click the magnifying glass or press Ctrl+F (⌘F on Mac). Type a word or phrase to search across pages, ignoring capitalization. Enable Whole words to exclude partial matches. Enter and Shift+Enter move forward and back while the input is focused. Escape closes search. Highlights leave the vocabulary controls clickable. Search uses the PDF text layer, including existing OCR. It cannot read text from image-only scans.

Ctrl+Shift+right-click a spot on a PDF to save a red bookmark at that position. Multiple spots can share a page. Click a red marker to name or remove it, or open Bookmarks and choose its page button to return to that spot at the current zoom. The footer icon still toggles a whole-page bookmark.

Expand Define root or Edit root below the Root field to edit the shared vocabulary entry. Its translation, status, word types, notes, example and optional further root are independent of the current word. Save term and root saves both. Linking a root without editing its fields leaves its entry unchanged.

Click a word and select Ignore this one to hide the highlight, hover preview and automatic lookup for that occurrence only. Earlier page-wide exclusions are inactive because they lack a position. Click the unhighlighted word to restore it. The book counts a term while at least one occurrence or drawing label remains active. Globally ignored terms are excluded from both book counts. Saved translations remain available when restored.

### German speech

The word and root speakers use [Piper Thorsten medium](https://huggingface.co/rhasspy/piper-voices/tree/main/de/de_DE/thorsten/medium) (CC0 training data), [espeak-phonemizer](https://www.npmjs.com/package/espeak-phonemizer) and ONNX Runtime Web. The first German playback loads the engine and stores the 63 MB model in IndexedDB when available. Speech runs in a worker on your device. Dictionary lookups are separate. Long passages over 300 characters and other languages use device speech.

The npm build and dev scripts use curl and sha256sum to provision the pinned model. Run APP_URL=http://localhost:4173 node voice-check.mjs against npm run preview with Chromium installed.

### German pronunciation practice

Open Practice and choose saved German vocabulary, a book, familiarity level or word type. Listen plays the reference voice. Record allows up to five seconds and stops the microphone before processing. Replay mine plays the current attempt. Word matches compare the transcript to the term ignoring capitalization and punctuation. Short words and homophones can be misrecognized. Counts are independent of vocabulary familiarity.

[Whisper Tiny multilingual](https://huggingface.co/Xenova/whisper-tiny) runs locally via Transformers.js and single-threaded ONNX Runtime Web. The first recording loads about 42 MB of model files plus the runtime. Model files and per-word results are stored in IndexedDB. Audio is held in memory only. Closing Practice releases both speech workers. The build verifies the model assets against whisper.sha256. Run APP_URL=http://localhost:4173 node practice-check.mjs against npm run preview for a synthetic microphone test.

### Noisy microphones

Practice requests browser echo cancellation, noise suppression and voice isolation where available. The local [RNNoise](https://github.com/xiph/rnnoise) model runs on each clip at 48 kHz before replay and transcription, using [Shiguredo RNNoise WASM](https://github.com/shiguredo/rnnoise-wasm). A short run of speech activity is required before Whisper is called or a result can count. Replay uses the cleaned recording. Whisper receives a 16 kHz copy trimmed around speech. The filter targets fan noise and hiss. Other people speaking can still trigger detection. Very soft speech may require another try.

### Reviewing pasted vocabulary

Under Vocabulary, open Import German vocabulary and paste one German word and its English translation per line. If a meaning differs, choose Saved, Pasted or Combine (for example, she / they) for each word, then select Apply import. Saved meanings are selected by default. Multiple pasted meanings for a new word are also offered as alternatives. Back to paste lets you edit the list before anything is written. Existing entries keep every field except the chosen translation. New entries start at level 1.
