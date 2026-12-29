import { pageWords } from "./words.mjs";
import { german } from "./dictionary.js";
import * as pdf from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { get, set } from "idb-keyval";
import {
  createIcons,
  BookOpen,
  BookOpenText,
  Library,
  Layers,
  Plus,
  Minus,
  Scan,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  FileText,
  NotebookText,
  Volume2,
  Trash2,
  ArrowUpRight,
  X,
  Check,
  EyeOff,
} from "lucide";
pdf.GlobalWorkerOptions.workerSrc = worker;
const $ = (s) => document.querySelector(s);
const {
  reader,
  library,
  vocab,
  upload,
  file,
  filename,
  prev,
  next,
  num,
  count,
  minus,
  plus,
  zoom,
  fit,
  lights,
  desk,
  sheet,
  lang,
  word,
  speak,
  remove,
  levels,
  meaning,
  note,
  context,
  dict,
  translate,
  save,
  tip,
  closebox,
  heading,
  body,
} = Object.fromEntries(
  [...document.querySelectorAll("[id]")].map((el) => [el.id, el]),
);
const modal = $("dialog"),
  panel = $("article");
const icons = () =>
  createIcons({
    icons: {
      BookOpen,
      BookOpenText,
      Library,
      Layers,
      Plus,
      Minus,
      Scan,
      ChevronLeft,
      ChevronRight,
      Highlighter,
      FileText,
      NotebookText,
      Volume2,
      Trash2,
      ArrowUpRight,
      X,
      Check,
      EyeOff,
    },
  });
for (const code of "es en fr de it pt nl ru ja zh ko ar pl tr sv da no fi cs el he hi vi th id uk ro ca hu fa bn ta ur sw la".split(
  " ",
))
  lang.add(
    new Option(
      new Intl.DisplayNames("en", { type: "language" }).of(code),
      code,
    ),
  );
const colors = [
  "#c2ddff",
  "#ffcfc6",
  "#ffdfad",
  "#ffeda0",
  "#e6edac",
  "#c6ebcf",
  "#91dac1",
  "#e7eae9",
];
const statuses = ["New", "1", "2", "3", "4", "5", "Known", "Ignored"];
colors.forEach((c, i) => {
  const b = document.createElement("button");
  b.style.background = c;
  b.title = statuses[i];
  b.textContent = ["N", 1, 2, 3, 4, 5, "✓", ""][i];
  if (i === 7) b.innerHTML = '<i data-lucide="eye-off"></i>';
  b.onclick = () => choose(i);
  levels.append(b);
});
icons();
const sample = { name: "La costa.pdf", page: 1, language: "es" };
const stateKey = "LUPJ:state:v1";
const state = await get(stateKey).catch((error) => {
  alert("Cannot access IndexedDB. Enable site storage and reload Folio.");
  throw error;
});
const legacy =
  !state && localStorage.books && localStorage.terms
    ? JSON.parse(localStorage.books)
    : null;
const migrate = legacy?.sample?.name === sample.name;
let books = state?.books ?? (migrate ? legacy : { sample });
let terms =
  state?.terms ??
  (migrate ? JSON.parse(localStorage.terms) : null) ??
  Object.fromEntries(
    [
      ["pueblo", "village, town", 3, "Masculine noun · el pueblo"],
      ["amanecer", "dawn", 1],
      ["lentamente", "slowly", 2],
      ["dorada", "golden", 4],
      ["mar", "sea", 5],
      ["calles", "streets", 2],
      ["cesta", "basket", 1],
      ["puerto", "harbor", 3],
      ["barca", "boat", 1],
    ].map(([term, translation, status, notes = ""]) => [
      "es:" + term,
      { term, translation, status, notes },
    ]),
  );
let doc,
  id,
  book,
  level,
  scale = 100,
  content = "",
  nodes = [],
  revision = 0;
const key = (t) => lang.value + ":" + t.toLocaleLowerCase(lang.value);
async function persist() {
  try {
    await set(stateKey, {
      books,
      terms,
      current: id,
      automatic: automatic.checked,
    });
    return true;
  } catch (error) {
    console.error(error);
    alert(
      "Could not save changes in IndexedDB. Check free space and browser storage settings.",
    );
    return false;
  }
}
function requestPersistence() {
  navigator.storage?.persist?.().catch(console.warn);
}
const base = new URL(import.meta.env.BASE_URL, document.baseURI).href;

function choose(i) {
  level = i;
  [...levels.children].forEach((b, j) => b.classList.toggle("chosen", i === j));
  save.textContent = "Save term";
}
const automatic = $("#automatic");
automatic.checked = state?.automatic ?? true;
automatic.onchange = () => {
  persist();
  german(word.textContent, lang.value);
};
let selectionParts = [];
function edit(t, example = "", parts = []) {
  selectionParts = parts;
  for (const point of sheet.querySelectorAll(".point"))
    point.classList.toggle(
      "picked",
      parts.some((p) => p.pin === point.item.pin),
    );
  for (const b of hits)
    b.mark.classList.toggle(
      "picked",
      parts.some((part) => part.start === b.item.start),
    );
  german(t, lang.value);
  panel.hidden = !t;
  if (!t) return;
  const data = terms[key(t)];
  word.textContent = t;
  meaning.value = data?.translation || "";
  note.value = data?.notes || "";
  choose(data?.status ?? 0);
  remove.hidden = !data;
  dict.href = "https://en.wiktionary.org/wiki/" + encodeURIComponent(t);
  translate.href =
    "https://translate.google.com/?sl=" +
    lang.value +
    "&tl=" +
    (lang.value === "en" ? "es" : "en") +
    "&text=" +
    encodeURIComponent(t) +
    "&op=translate";
  context.textContent = example || data?.example || "No sentence saved.";
  const off = context.textContent.toLowerCase().indexOf(t.toLowerCase());
  if (off >= 0) {
    const s = context.textContent,
      m = document.createElement("mark");
    m.textContent = s.slice(off, off + t.length);
    m.style.background = colors[level];
    context.replaceChildren(s.slice(0, off), m, s.slice(off + t.length));
  }
  $("aside").scrollTop = 0;
}
let hits = [];
const preview = document.createElement("div");
preview.id = "gloss";
preview.hidden = true;
preview.setAttribute("role", "tooltip");
document.body.append(preview);
function hidePreview() {
  preview.hidden = true;
}
function hitAt(event) {
  const point = event.target.closest(".point");
  if (point) return point.item;
  const page = sheet.getBoundingClientRect();
  const x = event.clientX - page.left,
    y = event.clientY - page.top;
  return hits.find(
    (b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom,
  )?.item;
}
sheet.addEventListener("pointermove", (event) => {
  if (event.buttons || event.pointerType === "touch") return hidePreview();
  const item = hitAt(event);
  if (!item) return hidePreview();
  const data = terms[key(item.term)];
  if (!item.pin && !data?.translation && !data?.notes) return hidePreview();
  const lines = [item.term, data?.translation, data?.notes].filter(Boolean);
  const label = lines.join("\n");
  if (preview.hidden || preview.textContent !== label) {
    preview.textContent = label;
    preview.hidden = false;
  }
  const x = Math.min(event.clientX + 12, innerWidth - preview.offsetWidth - 10);
  const y =
    event.clientY + 20 + preview.offsetHeight < innerHeight
      ? event.clientY + 20
      : event.clientY - preview.offsetHeight - 10;
  preview.style.left = Math.max(8, x) + "px";
  preview.style.top = Math.max(8, y) + "px";
});
sheet.addEventListener("pointerleave", hidePreview);
sheet.addEventListener("pointerdown", hidePreview);
desk.addEventListener("scroll", hidePreview);
function drawPoints() {
  sheet.querySelectorAll(".point").forEach((el) => el.remove());
  for (const pin of book.points || []) {
    if (pin.page !== book.page || pin.language !== lang.value) continue;
    const el = document.createElement("button");
    el.className = "point";
    el.item = { term: pin.term, pin };
    el.setAttribute("aria-label", pin.term);
    el.style.left = pin.x * 100 + "%";
    el.style.top = pin.y * 100 + "%";
    el.style.background = colors[terms[key(pin.term)]?.status ?? 0];
    sheet.append(el);
  }
}
sheet.addEventListener("contextmenu", (event) => {
  if (!book || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  hidePreview();
  const old = event.target.closest(".point")?.item.pin;
  const box = sheet.getBoundingClientRect();
  const pin = old || {
    x: (event.clientX - box.left) / box.width,
    y: (event.clientY - box.top) / box.height,
    page: book.page,
  };
  show(old ? "Edit point" : "Label a drawing");
  const form = document.createElement("form");
  const input = document.createElement("input");
  input.placeholder = "Word or phrase";
  input.setAttribute("aria-label", "Point label");
  input.value = old?.term || "";
  input.required = true;
  input.maxLength = 150;
  const language = lang.cloneNode(true);
  language.id = "pointLanguage";
  language.value = old?.language || "de";
  const hint = document.createElement("p");
  hint.textContent =
    "Points appear in their selected language. Saving switches the reader to that language.";
  const submit = document.createElement("button");
  submit.className = "primary";
  submit.textContent = old ? "Update point" : "Add point";
  form.append(input, language, hint, submit);
  body.append(form);
  if (old)
    action("Remove point", async () => {
      book.points = book.points.filter((p) => p !== old);
      await persist();
      modal.close();
      highlight();
      edit("");
    });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const term = input.value.trim().replace(/\s+/g, " ");
    if (!term) return;
    pin.term = term;
    pin.language = language.value;
    if (!old) (book.points ??= []).push(pin);
    book.language = lang.value = pin.language;
    requestPersistence();
    modal.close();
    highlight();
    edit(term, "", [{ term, pin }]);
    await persist();
  };
  input.focus();
  input.select();
});
sheet.addEventListener("click", (event) => {
  if (
    event.detail > 1 ||
    (!event.target.closest(".point") && !getSelection().isCollapsed)
  )
    return;
  const item = hitAt(event);
  if (!item) return;
  const parts =
    event.ctrlKey || event.metaKey ? [...selectionParts, item] : [item];
  const phrase = parts.map((part) => part.term).join(" ");
  const examples = new Set(
    parts.filter((part) => !part.pin).map((part) => sentence(part.start)),
  );
  edit(phrase, [...examples].join(" … "), parts);
});
function highlight() {
  hits = [];
  sheet.querySelector(".ink")?.remove();
  const ink = document.createElement("div");
  ink.className = "ink";
  ink.setAttribute("aria-hidden", "true");
  const pageBox = sheet.getBoundingClientRect();
  const visible = lights.classList.contains("active");
  for (const item of pageWords(content, lang.value, terms)) {
    const { start, end, status } = item;
    const first = nodes.find((n) => n.end > start),
      last = nodes.find((n) => n.end >= end);
    if (!first || !last) continue;
    const range = new Range();
    range.setStart(first.node, start - first.start);
    range.setEnd(last.node, end - last.start);
    // Paint outside the PDF text layer, including for invisible OCR glyphs.
    for (const box of range.getClientRects()) {
      if (box.width < 0.5 || !box.height) continue;
      const mark = document.createElement("i");
      Object.assign(mark.style, {
        left: box.left - pageBox.left + "px",
        top: box.top - pageBox.top + "px",
        width: box.width + "px",
        height: box.height + "px",
        background: visible && status !== 7 ? colors[status] : "transparent",
      });
      mark.dataset.level = status;
      hits.push({
        item,
        mark,
        left: box.left - pageBox.left,
        right: box.right - pageBox.left,
        top: box.top - pageBox.top,
        bottom: box.bottom - pageBox.top,
      });
      ink.append(mark);
    }
  }
  sheet.append(ink);
  hidePreview();
  drawPoints();
}
function sentence(offset) {
  const block = content.lastIndexOf("\n", offset) + 1;
  offset -= block;
  return (
    [
      ...new Intl.Segmenter(lang.value, { granularity: "sentence" }).segment(
        content.slice(block).split("\n")[0],
      ),
    ]
      .find((s) => s.index + s.segment.length > offset)
      ?.segment.trim() || ""
  );
}
function select() {
  const s = getSelection();
  if (!s.rangeCount || s.isCollapsed) return;
  const r = s.getRangeAt(0);
  if (!sheet.contains(r.commonAncestorContainer)) return;
  const first = nodes.find((n) => n.node === r.startContainer),
    last = nodes.find((n) => n.node === r.endContainer);
  const selected =
    first && last
      ? content.slice(first.start + r.startOffset, last.start + r.endOffset)
      : s.toString();
  const t = selected.trim().replace(/\s+/g, " ");
  if (!t || t.length > 350) return;
  const start = (first?.start || 0) + r.startOffset;
  edit(t, sentence(start), [{ term: t, start }]);
}
document.addEventListener("selectionchange", select);
save.onclick = async () => {
  requestPersistence();
  const term = word.textContent;
  terms[key(term)] = {
    term,
    status: level,
    notes: note.value,
    translation: meaning.value,
    example: context.textContent,
  };
  if (!(await persist()) || word.textContent !== term) return;
  getSelection().removeAllRanges();
  highlight();
  edit(term, context.textContent, selectionParts);
  save.textContent = "✓ Saved";
};
for (const field of [meaning, note])
  field.oninput = () => (save.textContent = "Save term");
remove.onclick = () => {
  if (confirm("Delete this term?")) {
    delete terms[key(word.textContent)];
    persist();
    highlight();
    edit("");
  }
};
speak.onclick = () => {
  const u = new SpeechSynthesisUtterance(word.textContent);
  u.lang = lang.value === "de" ? "de-DE" : lang.value;
  u.onerror = () => alert("No voice available for this language.");
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
};
lights.onclick = () => {
  lights.classList.toggle("active");
  highlight();
};
lang.onchange = () => {
  book.language = lang.value;
  persist();
  highlight();
  edit("");
};
async function render(reset = true) {
  const rev = ++revision;
  num.value = book.page;
  count.textContent = doc.numPages;
  prev.disabled = book.page === 1;
  next.disabled = book.page === doc.numPages;
  zoom.textContent = scale + "%";
  const page = await doc.getPage(book.page);
  const width =
    desk.clientWidth - parseFloat(getComputedStyle(desk).paddingLeft) * 2;
  const factor =
    (Math.min(width, scale === "fit" ? width : 720) *
      (scale === "fit" ? 1 : scale / 100)) /
    page.getViewport({ scale: 1 }).width;
  if (scale === "fit") zoom.textContent = "Fit";
  const viewport = page.getViewport({ scale: factor });
  const canvas = document.createElement("canvas"),
    layer = document.createElement("div");
  const ratio = Math.min(
    2,
    devicePixelRatio + 0.5,
    4500 / Math.max(viewport.width, viewport.height),
  );
  canvas.width = viewport.width * ratio;
  canvas.height = viewport.height * ratio;
  canvas.style.width = "100%";
  layer.className = "textLayer";
  layer.style.setProperty("--scale-factor", factor);
  const text = new pdf.TextLayer({
    textContentSource: page.streamTextContent(),
    container: layer,
    viewport,
  });
  await Promise.all([
    page.render({
      viewport,
      canvasContext: canvas.getContext("2d"),
      transform: [ratio, 0, 0, ratio, 0, 0],
    }).promise,
    text.render(),
  ]);
  if (rev !== revision) return;
  sheet.style.width = viewport.width + "px";
  sheet.replaceChildren(canvas, layer);
  content = "";
  nodes = [];
  let previous;
  for (const span of text.textDivs) {
    const node = span.firstChild;
    if (!node?.length) continue;
    const box = span.getBoundingClientRect();
    if (previous && !/\s$/.test(content) && !/^\s/.test(node.data)) {
      const size = Math.min(previous.height, box.height);
      const gap = Math.max(
        box.left - previous.right,
        previous.left - box.right,
      );
      const newLine =
        span.previousSibling?.nodeName === "BR" ||
        Math.abs(box.bottom - previous.bottom) > size * 0.65;
      if (newLine && Math.abs(previous.height - box.height) > size * 0.3)
        content += "\n";
      else if (newLine || gap > size * 0.14) content += " ";
    }
    previous = box;
    const start = content.length;
    content += node.data;
    nodes.push({ node, start, end: content.length });
  }
  tip.textContent = content.trim()
    ? "Click a word. Ctrl-click or ⌘-click to add words, or drag to select a phrase. Blue means new."
    : "No selectable text on this page. A scanned PDF needs OCR.";
  tip.textContent += " Ctrl-right-click to add or edit a drawing point.";
  highlight();
  if (reset) {
    desk.scrollTo(0, 0);
    edit("");
    if (
      id === "sample" &&
      book.page === 1 &&
      lang.value === "es" &&
      terms["es:pueblo"]
    )
      edit(
        "pueblo",
        sentence(content.indexOf("pueblo", content.indexOf("amanecer"))),
      );
  }
  persist();
}
async function openBook(k, blob) {
  try {
    const source = {
      ...(k === "sample"
        ? { url: base + "Costa.pdf" }
        : { data: await (blob || (await get(k))).arrayBuffer() }),
      standardFontDataUrl: base + "standard_fonts/",
      cMapUrl: base + "cmaps/",
      cMapPacked: true,
    };
    const loaded = await pdf.getDocument(source).promise;
    if (blob) {
      requestPersistence();
      await set(k, blob);
      books[k] = { name: blob.name, page: 1, language: lang.value };
    }
    doc?.destroy();
    doc = loaded;
    book = books[k];
    id = k;
    filename.textContent = book.name;
    lang.value = book.language;
    scale = 100;
    modal.close();
    await render();
  } catch (e) {
    console.error(e);
    if (e.name === "QuotaExceededError")
      return alert("Storage full. Free up space to import this PDF.");
    alert("Cannot open this PDF. Try an unlocked PDF file.");
  }
}
upload.onclick = () => file.click();
file.onchange = () => {
  if (file.files[0]) openBook(crypto.randomUUID(), file.files[0]);
  file.value = "";
};
function go(n) {
  book.page = Math.max(1, Math.min(doc.numPages, parseInt(n) || 1));
  render();
}
prev.onclick = () => go(book.page - 1);
next.onclick = () => go(book.page + 1);
num.onchange = () => go(num.value);
function resize(n) {
  scale = n;
  render(false);
}
minus.onclick = () => resize(Math.max(40, (+scale || 100) - 10));
plus.onclick = () => resize(Math.min(300, (+scale || 100) + 10));
fit.onclick = () => resize("fit");
zoom.onclick = () => resize(100);
let timer;
window.onresize = () => {
  clearTimeout(timer);
  timer = setTimeout(() => doc && render(false), 150);
};
reader.onclick = () => desk.scrollTo(0, 0);
closebox.onclick = () => modal.close();
function show(title) {
  heading.textContent = title;
  body.replaceChildren();
  modal.showModal();
}
function action(label, fn) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = fn;
  body.append(b);
  return b;
}
library.onclick = () => {
  show("Library");
  for (const [k, b] of Object.entries(books))
    action(
      b.name + " · " + b.language.toUpperCase() + " · Page " + b.page,
      () => openBook(k),
    );
  action("+ Open PDF", () => {
    modal.close();
    file.click();
  });
};
vocab.onclick = () => {
  const items = Object.entries(terms)
    .filter(([k]) => k.startsWith(lang.value + ":"))
    .map(([, v]) => v);
  show("Vocabulary · " + items.length);
  const search = document.createElement("input");
  search.placeholder = "Search " + lang.selectedOptions[0].text + " terms";
  body.append(search);
  const rows = items.map((v) =>
    action(v.term + " — " + v.translation + " · " + statuses[v.status], () => {
      modal.close();
      edit(v.term);
    }),
  );
  search.oninput = () =>
    rows.forEach(
      (b) =>
        (b.hidden = !b.textContent
          .toLowerCase()
          .includes(search.value.toLowerCase())),
    );
  action("Export vocabulary (JSON)", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(terms, null, 2)]));
    a.download = "folio.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
};
id = state?.current || (migrate && localStorage.current) || "sample";
if (migrate && (await persist())) {
  for (const field of ["books", "terms", "current"])
    localStorage.removeItem(field);
}
openBook(id);
