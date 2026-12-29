let timer;
const lookup = document.querySelector("#lookup");
const result = document.querySelector("#definition");
const link = document.querySelector("#dictcc");
const auto = document.querySelector("#automatic");

export function german(term, language) {
  clearTimeout(timer);
  term = term.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const query = encodeURIComponent(term);
  link.href = "https://www.dict.cc/?s=" + query;
  lookup.hidden = language !== "de" || !term;
  if (lookup.hidden || !auto.checked) {
    result.replaceChildren();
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
