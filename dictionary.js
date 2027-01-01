let timer, pending;
const cache = new Map();
const lookup = document.querySelector("#lookup");
const result = document.querySelector("#definition");
const link = document.querySelector("#dictcc");
const auto = document.querySelector("#automatic");

export function german(term, language, provider) {
  pending?.abort();
  pending = null;
  clearTimeout(timer);
  term = term.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const query = encodeURIComponent(term);
  link.href = "https://www.dict.cc/?s=" + query;
  lookup.hidden = language !== "de" || !term;
  if (lookup.hidden || !auto.checked) {
    result.replaceChildren();
    return;
  }
  if (provider === "google") {
    result.textContent = "Translating…";
    timer = setTimeout(() => translateGerman(term), 320);
    return;
  }
  if (term.length > 80 || term.split(/\s+/).length > 5) {
    result.textContent = "Choose a word or short phrase for dict.cc.";
    return;
  }
  const url = "https://m.dict.cc/?s=" + query;
  if (result.querySelector("iframe")?.src === url) return;
  result.textContent = "Looking up “" + term + "”…";
  // Wait for the user to finish dragging before sending a phrase.
  timer = setTimeout(() => {
    const frame = document.createElement("iframe");
    frame.title = "dict.cc German–English dictionary for " + term;
    frame.referrerPolicy = "no-referrer";
    frame.sandbox = "allow-scripts allow-same-origin allow-forms allow-popups";
    frame.src = url;
    result.replaceChildren(frame);
  }, 320);
}

async function translateGerman(term) {
  const controller = new AbortController();
  pending = controller;
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    let text = cache.get(term);
    if (!text) {
      const params = new URLSearchParams({
        client: "gtx",
        sl: "de",
        tl: "en",
        dt: "t",
        q: term,
      });
      const response = await fetch(
        "https://translate.googleapis.com/translate_a/single?" + params,
        {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        },
      );
      if (!response.ok) throw Error(response.status);
      const data = await response.json();
      text = data[0]
        .map((row) => row[0])
        .join("")
        .trim();
      if (!text) throw Error("Empty translation");
      if (controller.signal.aborted) return;
      if (cache.size >= 200) cache.delete(cache.keys().next().value);
      cache.set(term, text);
    }
    const title = document.createElement("b");
    title.textContent = "Google Translate · DE → EN";
    const translation = document.createElement("p");
    translation.textContent = text;
    const use = document.createElement("button");
    use.textContent = "Use translation";
    use.onclick = () => {
      const field = document.querySelector("#meaning");
      field.value = text;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    result.replaceChildren(title, translation, use);
  } catch {
    if (pending === controller)
      result.textContent =
        "Google Translate is unavailable. Try dict.cc or open Google Translate above.";
  } finally {
    clearTimeout(timeout);
    if (pending === controller) pending = null;
  }
}
