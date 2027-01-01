// Clean lookup text only. Keep punctuation inside phrases and in the PDF.
export function cleanTerm(text) {
  return text
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/[.,…，。． ]+$/u, "");
}

// Keep PDF.js text nodes intact for native selection, copying and OCR alignment.
export function pageWords(content, language, terms, joins = []) {
  const segments = new Intl.Segmenter(language, { granularity: "word" });
  const words = [];
  for (const { segment, index, isWordLike } of segments.segment(content)) {
    if (!isWordLike || !/\p{L}/u.test(segment)) continue;
    const saved = terms[language + ":" + segment.toLocaleLowerCase(language)];
    words.push({
      ordinal: words.length,
      start: index,
      end: index + segment.length,
      term: segment,
      status: saved?.status ?? 0,
    });
  }
  // Bind a correction only when the original sequence still occupies these exact slots.
  const occupied = new Set();
  const linked = [];
  for (const join of joins) {
    if (join.language !== language) continue;
    const data = terms[language + ":" + join.term.toLocaleLowerCase(language)];
    if (!data) continue;
    const parts = words.slice(
      join.ordinal,
      join.ordinal + join.fragments.length,
    );
    if (
      parts.length !== join.fragments.length ||
      parts.some((p, i) => p.term !== join.fragments[i] || occupied.has(p))
    )
      continue;
    parts.forEach((p) => occupied.add(p));
    linked.push({
      start: parts[0].start,
      end: parts.at(-1).end,
      term: join.term,
      status: data.status,
      parts,
      join,
    });
  }
  const phrases = [];
  for (const [key, v] of Object.entries(terms)) {
    if (
      !key.startsWith(language + ":") ||
      !v.term.trim() ||
      cleanTerm(v.term) !== v.term
    )
      continue;
    // Single words already have their status. Also match saved expressions spanning several segments.
    const pieces = [...segments.segment(v.term)];
    if (pieces.length === 1 && pieces[0].isWordLike && /\p{L}/u.test(v.term))
      continue;
    if (v.localJoin) continue;
    const esc = v.term
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\s+/g, "\\s+");
    const loose = ["zh", "ja", "th"].includes(language);
    const re = new RegExp(
      loose ? esc : "(?<![\\p{L}\\p{N}])" + esc + "(?![\\p{L}\\p{N}])",
      "giu",
    );
    for (const m of content.matchAll(re))
      phrases.push({
        start: m.index,
        end: m.index + m[0].length,
        term: v.term,
        status: v.status,
      });
  }
  phrases.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged = [];
  for (const item of [...phrases, ...words].sort(
    (a, b) => a.start - b.start || b.end - a.end,
  )) {
    if (
      occupied.has(item) ||
      linked.some((link) => item.start < link.end && item.end > link.start)
    )
      continue;
    if (!merged.length || item.start >= merged.at(-1).end) merged.push(item);
  }
  return [...merged, ...linked].sort((a, b) => a.start - b.start);
}

// Mask references only in the reading text. Keep UTF-16 offsets aligned with
// the unmodified PDF.js spans, including multi-digit and rotated footnotes.
export function readingRuns(items) {
  let base;
  return items.map(({ str = "", transform }) => {
    const text = str.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/gu, " ");
    if (base && /^\s*\d+[.,;)]?\s*$/.test(text)) {
      const [a, b, , , x, y] = base;
      const size = Math.hypot(a, b);
      const rise = ((transform[5] - y) * a - (transform[4] - x) * b) / size;
      if (
        rise > size * 0.12 &&
        rise < size &&
        Math.hypot(transform[0], transform[1]) <= size * 1.05
      )
        return text.replace(/\d/g, " ");
    }
    if (text.trim()) base = /\p{L}/u.test(text) ? transform : null;
    return text;
  });
}
