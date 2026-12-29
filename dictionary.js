const cache = new Map();
let timer, pending;
const lookup = document.querySelector("#lookup");
const result = document.querySelector("#definition");
const link = document.querySelector("#dictcc");
const auto = document.querySelector("#automatic");

async function query(term, signal) {
  if (cache.has(term)) return cache.get(term);
  const response = await fetch(
    "https://freedictionaryapi.com/api/v1/entries/de/" +
      encodeURIComponent(term),
    { signal, referrerPolicy: "no-referrer" },
  );
  if (!response.ok && response.status !== 404) throw Error(response.status);
  const entries = response.ok ? (await response.json()).entries : [];
  cache.set(term, entries);
  return entries;
}

export function german(term, language) {
  clearTimeout(timer);
  pending?.abort();
  lookup.hidden = language !== "de" || !term;

  term = term.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  link.href = "https://www.dict.cc/?s=" + encodeURIComponent(term);
  if (lookup.hidden) return;
  result.replaceChildren();
  if (!auto.checked) return;
  if (!term || term.length > 80 || term.split(/\s+/).length > 5) {
    result.textContent = "Select a word or short phrase for automatic lookup.";
    return;
  }
  result.textContent = "Looking up German…";
  pending = new AbortController();
  const { signal } = pending;
  timer = setTimeout(async () => {
    const timeout = setTimeout(() => {
      if (!signal.aborted) {
        pending.abort();
        result.textContent = "Lookup timed out. Try dict.cc.";
      }
    }, 8000);
    try {
      const lower = term.toLowerCase();
      for (const form of new Set([
        term,
        lower,
        lower[0].toUpperCase() + lower.slice(1),
      ])) {
        const entries = await query(form, signal);
        if (signal.aborted) return;
        if (!entries?.length) continue;
        const ipa = entries
          .flatMap((e) => e.pronunciations || [])
          .find((p) => p.type === "ipa")?.text;
        const senses = entries
          .flatMap((e) => e.senses || [])
          .map((s) => s.definition)
          .filter(Boolean);
        const title = document.createElement("b");
        title.textContent = [form, entries[0].partOfSpeech, ipa]
          .filter(Boolean)
          .join(" · ");
        result.replaceChildren(title);
        for (const definition of [...new Set(senses)].slice(0, 3)) {
          const choice = document.createElement("button");
          choice.textContent = definition;
          choice.title = "Use as translation";
          choice.onclick = () => {
            const field = document.querySelector("#meaning");
            field.value = definition;
            field.dispatchEvent(new Event("input"));
          };
          result.append(choice);
        }
        const source = document.createElement("a");
        source.href =
          "https://en.wiktionary.org/wiki/" +
          encodeURIComponent(form) +
          "#German";
        source.target = "_blank";
        source.rel = "noopener";
        source.textContent = "Wiktionary via Free Dictionary API";
        const license = source.cloneNode();
        license.href = "https://creativecommons.org/licenses/by-sa/4.0/";
        license.textContent = "CC BY-SA 4.0";
        result.append(source, license);
        return;
      }
      result.textContent = "No entry found. Try dict.cc or the base form.";
    } catch {
      if (!signal.aborted)
        result.textContent =
          "Dictionary unavailable. Try dict.cc or the speaker.";
    } finally {
      clearTimeout(timeout);
    }
  }, 400);
}
