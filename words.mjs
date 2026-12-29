// Keep PDF.js text nodes intact for native selection, copying and OCR alignment.
export function pageWords(content, language, terms) {
  const segments = new Intl.Segmenter(language, { granularity: "word" });
  const words = [];
  for (const { segment, index, isWordLike } of segments.segment(content)) {
    if (!isWordLike || !/\p{L}/u.test(segment)) continue;
    const saved = terms[language + ":" + segment.toLocaleLowerCase(language)];
    words.push({
      start: index,
      end: index + segment.length,
      term: segment,
      status: saved?.status ?? 0,
    });
  }
  const phrases = [];
  for (const [key, v] of Object.entries(terms)) {
    if (!key.startsWith(language + ":") || !v.term.trim()) continue;
    // Single words already have their status. Also match saved expressions spanning several segments.
    const pieces = [...segments.segment(v.term)];
    if (pieces.length === 1 && pieces[0].isWordLike && /\p{L}/u.test(v.term))
      continue;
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
    if (!merged.length || item.start >= merged.at(-1).end) merged.push(item);
  }
  return merged;
}
