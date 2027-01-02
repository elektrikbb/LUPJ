import { openPractice } from "./practice.js";
import { playVoice, stopVoice } from "./speech.js";
import { setupFind } from "./find.mjs";
import { wordTypes } from "./word-types.mjs";
import { cleanTerm, pageWords, readingRuns } from "./words.mjs";
import { german } from "./dictionary.js";
import * as pdf from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { get, set } from "idb-keyval";
import {
  createIcons,
  BookOpen,
  BookOpenText,
  Library,
  Mic,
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
const finder = setupFind({ navigate: go, desk, sheet, modal });
const icons = () =>
  createIcons({
    icons: {
      BookOpen,
      BookOpenText,
      Library,
      Mic,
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
  "#89c4ff",
  "#ff878d",
  "#ffb358",
  "#ffe85c",
  "#c5a2ff",
  "#65dfdd",
  "#79dc81",
  "#e7eae9",
];
const statuses = ["New", "1", "2", "3", "4", "5", "Known", "Ignored"];
colors.forEach((c, i) => {
  const b = document.createElement("button");
  b.style.background = c;
  b.title = i === 7 ? "Ignore across all books" : statuses[i];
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
// Repair older drag selections without overwriting an existing definition.
for (const [old, entry] of Object.entries(terms)) {
  const term = cleanTerm(entry.term);
  if (!term || term === entry.term) continue;
  const language = old.split(":")[0];
  const next = language + ":" + term.toLocaleLowerCase(language);
  if (terms[next]) continue;
  terms[next] = { ...entry, term };
  delete terms[old];
}
for (const entry of Object.values(terms))
  if (entry.root) entry.root = cleanTerm(entry.root);
for (const b of Object.values(books)) {
  for (const item of [...(b.points || []), ...(b.joins || [])])
    item.term = cleanTerm(item.term) || item.term;
}
let doc,
  id,
  book,
  level,
  scale = 100,
  content = "",
  nodes = [],
  revision = 0;
const key = (t) => lang.value + ":" + t.toLocaleLowerCase(lang.value);
const capital = $("#capital"),
  rootCapital = $("#rootCapital");
function spelling(t, upper = terms[key(t)]?.capital) {
  const lower = t.toLocaleLowerCase(lang.value);
  return upper
    ? lower.charAt(0).toLocaleUpperCase(lang.value) + lower.slice(1)
    : lower;
}
async function persist() {
  try {
    await set(stateKey, {
      books,
      terms,
      current: id,
      automatic: automatic.checked,
      lookupProvider: provider,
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
let provider = state?.lookupProvider === "google" ? "google" : "dictcc";
const providers = $("#providers");
function updateProvider() {
  for (const b of providers.children)
    b.setAttribute("aria-pressed", b.dataset.provider === provider);
}
updateProvider();
providers.onclick = (e) => {
  const next = e.target.dataset.provider;
  if (!next || next === provider) return;
  provider = next;
  updateProvider();
  persist();
  german(word.textContent, lang.value, provider);
};
automatic.onchange = () => {
  persist();
  german(word.textContent, lang.value, provider);
};
const rootField = $("#rootWord"),
  family = $("#family"),
  suggestions = $("#roots");
const rootEditor = $("#rootEditor"),
  rootLevels = $("#rootLevels");
let rootStatus = 0,
  rootDraftKey = "",
  rootDirty = false;
const rootDrafts = new Map();

function rootChanged() {
  rootDirty = true;
  save.textContent = "Save both";
}
const rootTypes = wordTypes($("#rootTypes"), rootChanged);
function selectRootLevel(i) {
  rootStatus = i;
  [...rootLevels.children].forEach((button, n) => {
    button.classList.toggle("chosen", n === i);
    button.setAttribute("aria-pressed", n === i);
  });
}
[...levels.children].forEach((el, i) => {
  const b = el.cloneNode(true);
  b.setAttribute("aria-label", "Root status " + statuses[i]);
  b.onclick = () => {
    selectRootLevel(i);
    rootChanged();
  };
  rootLevels.append(b);
});
for (const field of rootEditor.querySelectorAll("textarea,#rootParent"))
  field.oninput = rootChanged;
function rootValues() {
  return {
    translation: $("#rootMeaning").value,
    notes: $("#rootNotes").value,
    example: $("#rootExample").value,
    root: cleanTerm($("#rootParent").value),
    capital: rootCapital.checked,
    types: rootTypes.get(),
    status: rootStatus,
  };
}
function loadRoot(reset = false) {
  if (reset) {
    rootDrafts.clear();
    rootEditor.open = false;
    $("#rootTypes").open = false;
  } else if (rootDirty) rootDrafts.set(rootDraftKey, rootValues());
  const raw = cleanTerm(rootField.value);
  const name = spelling(raw, rootDrafts.get(key(raw))?.capital);
  rootDraftKey = key(name);
  rootDirty = rootDrafts.has(rootDraftKey);
  rootEditor.hidden = !name || rootDraftKey === key(word.textContent);
  if (rootEditor.hidden) return;
  const saved = terms[rootDraftKey];
  const data = rootDrafts.get(rootDraftKey) || saved || {};
  $("#rootTitle").textContent =
    (saved ? "Edit root · " : "Define root · ") +
    name +
    (data.translation ? " — " + data.translation : "");
  $("#rootMeaning").value = data.translation || "";
  $("#rootNotes").value = data.notes || "";
  $("#rootExample").value = data.example || "";
  $("#rootParent").value = data.root || "";
  $("#rootTypes").hidden = lang.value !== "de";
  rootCapital.checked = !!data.capital;
  rootTypes.set(data.types);
  selectRootLevel(data.status ?? 0);
  $("#rootDict").hidden = lang.value !== "de";
  $("#rootDict").href = "https://www.dict.cc/?s=" + encodeURIComponent(name);
  $("#rootWiki").href =
    "https://en.wiktionary.org/wiki/" + encodeURIComponent(name);
}
rootCapital.onchange = () => {
  rootChanged();
  rootField.value = spelling(cleanTerm(rootField.value), rootCapital.checked);
  loadRoot();
};
rootField.addEventListener("input", () => loadRoot());
$("#saveBoth").onclick = () => save.click();
$("#rootSpeak").onclick = () =>
  pronounce(spelling(cleanTerm(rootField.value), rootCapital.checked));

let relatives = new Map();
function rebuildFamilies() {
  relatives = new Map();
  const options = new Map();
  for (const [k, v] of Object.entries(terms)) {
    if (!k.startsWith(lang.value + ":")) continue;
    options.set(k, spelling(v.term));
    if (!v.root) continue;
    const parent = key(v.root);
    options.set(parent, spelling(v.root));
    if (!relatives.has(parent)) relatives.set(parent, []);
    relatives.get(parent).push(v);
  }
  suggestions.replaceChildren(
    ...[...options.values()]
      .sort((a, b) => a.localeCompare(b, lang.value))
      .map((t) => new Option(t, t)),
  );
}
function renderFamily(t) {
  family.replaceChildren();
  const parent = terms[key(t)]?.root;
  const children = relatives.get(key(parent || t)) || [];
  for (const name of [parent, ...children.map((v) => v.term)]) {
    if (!name || key(name) === key(t)) continue;
    const b = document.createElement("button");
    const data = terms[key(name)];
    b.textContent =
      (name === parent ? "Root · " : "") +
      spelling(name) +
      (data?.translation ? " — " + data.translation : "") +
      (name === parent && data?.types?.length
        ? " · " + data.types.join(", ")
        : "");
    b.onclick = () => edit(name);
    family.append(b);
  }
}
const stats = $("#stats"),
  bookmark = $("#bookmark"),
  listMarks = $("#listMarks");
const progress = new Map();
let indexing = false;
const wordLists = new Map();
function bookCounts(k, b) {
  const list = wordLists.get(k + ":" + b.language);
  if (!list) return null;
  const counts = new Map(list);
  const prefix = b.language + ":";
  for (const join of b.joins || []) {
    if (join.language !== b.language) continue;
    const t = join.term.toLocaleLowerCase(b.language);
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  // Each stored occurrence is offset:language:term. Never mutate the cached totals.
  for (const ids of Object.values(b.ignoredOccurrences || {})) {
    for (const id of ids) {
      const entry = id.slice(id.indexOf(":") + 1);
      if (!entry.startsWith(prefix)) continue;
      const t = entry.slice(prefix.length);
      if (counts.has(t)) counts.set(t, counts.get(t) - 1);
    }
  }
  // Drawing labels are independent of ignored text on the page.
  for (const point of b.points || [])
    if (point.language === b.language)
      counts.set(point.term.toLocaleLowerCase(b.language), 1);
  return counts;
}
$("#practice").onclick = () => openPractice(terms, books, bookCounts, statuses);
function inventory(k, b) {
  const counts = bookCounts(k, b);
  if (!counts) return progress.get(k) || "Counting words…";
  const prefix = b.language + ":";
  let unique = 0,
    defined = 0;
  for (const [t, count] of counts) {
    const data = terms[prefix + t];
    if (count <= 0 || data?.status === 7) continue;
    unique++;
    if (data?.translation?.trim()) defined++;
  }
  return (
    unique.toLocaleString() +
    " unique · " +
    defined.toLocaleString() +
    " defined"
  );
}
function updateBar() {
  if (!book) return;
  stats.textContent = inventory(id, book);
  const saved = Object.hasOwn(book.bookmarks || {}, book.page);
  bookmark.setAttribute("aria-pressed", saved);
  bookmark.title = saved ? "Remove bookmark" : "Bookmark this page";
  bookmark.setAttribute("aria-label", bookmark.title);
  listMarks.textContent = "Bookmarks (" + bookmarkCount(book) + ")";
  for (const row of body.querySelectorAll("[data-book]")) {
    const b = books[row.dataset.book];
    row.textContent =
      inventory(row.dataset.book, b) + " · " + bookmarkCount(b) + " bookmarks";
  }
}
async function indexBooks() {
  if (indexing) return;
  indexing = true;
  try {
    while (true) {
      const k = [id, ...Object.keys(books)].find(
        (k) => !wordLists.has(k + ":" + books[k].language) && !progress.has(k),
      );
      if (!k) break;
      const b = books[k],
        language = b.language,
        cache = k + ":" + language;
      let source;
      try {
        const saved = await get("words:v3:" + cache);
        if (saved) {
          wordLists.set(cache, saved);
          continue;
        }
        source = await pdf.getDocument({
          ...(k === "sample"
            ? { url: base + "Costa.pdf" }
            : { data: await (await get(k)).arrayBuffer() }),
          standardFontDataUrl: base + "standard_fonts/",
          cMapUrl: base + "cmaps/",
          cMapPacked: true,
        }).promise;
        const words = new Map(),
          segmenter = new Intl.Segmenter(language, { granularity: "word" });
        let skipped = 0;
        for (let n = 1; n <= source.numPages; n++) {
          if (language !== b.language) break;
          progress.set(k, "Counting words · " + n + "/" + source.numPages);
          if (n === 1 || n % 10 === 0) updateBar();
          const page = await source.getPage(n);
          try {
            const { items } = await page.getTextContent();
            const text = readingRuns(items)
              .map((run, i) => run + (items[i].hasEOL ? " " : ""))
              .join("");
            for (const { segment, isWordLike } of segmenter.segment(text))
              if (isWordLike && /\p{L}/u.test(segment)) {
                const t = segment.toLocaleLowerCase(language);
                words.set(t, (words.get(t) || 0) + 1);
              }
          } catch {
            skipped++;
          }
          page.cleanup();
          if (n % 5 === 0)
            await new Promise((resolve) => setTimeout(resolve, 10));
        }
        progress.delete(k);
        if (language !== b.language) continue;
        if (skipped) throw Error("Some pages could not be read");
        const list = [...words];
        wordLists.set(cache, list);
        await set("words:v3:" + cache, list);
      } catch (error) {
        console.warn(error);
        progress.set(k, "Count unavailable");
      } finally {
        updateBar();
        if (source) await source.destroy();
      }
    }
  } finally {
    indexing = false;
  }
}
bookmark.onclick = () => {
  if (!book) return;
  const marks = (book.bookmarks ??= {});
  if (Object.hasOwn(marks, book.page)) delete marks[book.page];
  else marks[book.page] = "";
  updateBar();
  persist();
};
function bookmarkCount(b) {
  return Object.keys(b.bookmarks || {}).length + (b.spots?.length || 0);
}
function drawSpots() {
  sheet.querySelectorAll(".readingSpot").forEach((el) => el.remove());
  for (const spot of book.spots || []) {
    if (spot.page !== book.page) continue;
    const el = document.createElement("button");
    el.className = "readingSpot";
    el.spot = spot;
    el.title = spot.name || "Reading bookmark · Click to name or remove";
    el.setAttribute("aria-label", el.title);
    el.style.left = spot.x * 100 + "%";
    el.style.top = spot.y * 100 + "%";
    el.innerHTML =
      '<svg viewBox="0 0 20 26" aria-hidden="true"><path d="M2 2h16v22l-8-5-8 5Z"/></svg>';
    el.onclick = (e) => {
      e.stopPropagation();
      openBookmarks(spot);
    };
    sheet.append(el);
  }
}
// Some browsers reserve Shift + right-click and never fire contextmenu.
sheet.addEventListener("pointerdown", (event) => {
  if (
    event.button !== 2 ||
    !event.shiftKey ||
    !(event.ctrlKey || event.metaKey) ||
    !book
  )
    return;
  event.preventDefault();
  const existing = event.target.closest(".readingSpot");
  if (existing) {
    openBookmarks(existing.spot);
    return;
  }
  const rect = sheet.getBoundingClientRect();
  const spot = {
    page: book.page,
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
    name: "",
  };
  (book.spots ??= []).push(spot);
  drawSpots();
  updateBar();
  requestPersistence();
  persist();
});
async function jumpToSpot(spot) {
  const targetBook = book;
  if (book.page !== spot.page) await go(spot.page);
  if (book !== targetBook || book.page !== spot.page) return;
  const marker = [...sheet.querySelectorAll(".readingSpot")].find(
    (el) => el.spot === spot,
  );
  if (!marker) return;
  const rect = sheet.getBoundingClientRect(),
    view = desk.getBoundingClientRect();
  desk.scrollBy(
    rect.left + rect.width * spot.x - view.left - view.width / 2,
    rect.top + rect.height * spot.y - view.top - view.height * 0.35,
  );
  marker.focus({ preventScroll: true });
  marker.animate(
    [
      { filter: "none" },
      { filter: "drop-shadow(0 0 7px #ed1237)" },
      { filter: "none" },
    ],
    {
      duration: 650,
    },
  );
}
listMarks.onclick = () => openBookmarks();
function openBookmarks(selected) {
  if (!book) return;
  hidePreview();
  show("Bookmarks");
  const hint = document.createElement("p");
  hint.textContent =
    "Ctrl + Shift + right-click on the PDF to mark an exact spot.";
  body.append(hint);
  const entries = [
    ...Object.keys(book.bookmarks || {}).map((page) => ({
      page: Number(page),
    })),
    ...(book.spots || []),
  ].sort((a, b) => a.page - b.page || (a.y ?? -1) - (b.y ?? -1) || a.x - b.x);
  let focus;
  for (const entry of entries) {
    const { page } = entry;
    const precise = entry.x !== undefined;
    const row = document.createElement("div");
    row.className = "row markrow";
    const jump = action("Page " + page, () => {
      modal.close();
      if (precise) jumpToSpot(entry);
      else go(page);
    });
    if (precise) {
      jump.className = "spotJump";
      jump.title = "Go to this position";
    }
    const label = document.createElement("input");
    label.placeholder = precise
      ? Math.round(entry.y * 100) + "% down · Add name"
      : "Add a name";
    label.setAttribute("aria-label", "Bookmark name for page " + page);
    label.value = precise ? entry.name : book.bookmarks[page];
    label.oninput = () => {
      if (precise) {
        entry.name = label.value;
        drawSpots();
      } else book.bookmarks[page] = label.value;
      persist();
    };
    const remove = action("Remove", () => {
      if (precise) {
        book.spots = book.spots.filter((s) => s !== entry);
        drawSpots();
      } else delete book.bookmarks[page];
      row.remove();
      updateBar();
      persist();
    });
    row.append(jump, label, remove);
    body.append(row);
    if (entry === selected) focus = label;
  }
  if (focus) {
    focus.focus();
    focus.select();
  }
}
const expandLookup = $("#expandLookup");
expandLookup.onclick = () => {
  const expanded = $("#lookup").classList.toggle("expanded");
  expandLookup.setAttribute("aria-expanded", String(expanded));
  expandLookup.title = expanded ? "Compact dict.cc" : "Expand dict.cc";
  expandLookup.textContent = expanded ? "−" : "⤢";
};
const typePanel = $("#wordTypes");
const types = wordTypes(typePanel, () => (save.textContent = "Save term"));
const controls = $("#joinControls");
let draftJoin;
function configureJoin(parts, separators) {
  controls.replaceChildren();
  controls.hidden = true;
  draftJoin = null;
  const linked = parts.length === 1 && parts[0].join;
  const pieces = linked ? parts[0].parts : parts;
  if (
    pieces.length < 2 ||
    !pieces.every(
      (p, i) =>
        Number.isInteger(p.ordinal) &&
        (!i || p.ordinal === pieces[i - 1].ordinal + 1),
    )
  )
    return;
  controls.hidden = false;
  const fragments = pieces.map((p) => p.term);
  const gaps = separators || linked?.gaps || fragments.slice(1).map(() => " ");
  draftJoin = {
    page: book.page,
    language: lang.value,
    ordinal: pieces[0].ordinal,
    fragments,
    gaps,
  };
  const label = document.createElement("b");
  label.textContent = "Join fragments";
  controls.append(label);
  gaps.forEach((gap, i) => {
    const row = document.createElement("div");
    row.className = "row";
    const selector = document.createElement("select");
    selector.setAttribute(
      "aria-label",
      "Join " + fragments[i] + " and " + fragments[i + 1],
    );
    for (const [name, value] of [
      ["Space", " "],
      ["Hyphen", "-"],
      ["No space", ""],
    ])
      selector.add(new Option(name, value));
    selector.value = gap;
    selector.onchange = () => {
      const next = gaps.slice();
      next[i] = selector.value;
      const t = fragments.reduce(
        (s, f, j) => s + (j ? next[j - 1] : "") + f,
        "",
      );
      const previous = word.textContent;
      const previousCapital = capital.checked;
      const previousTypes = types.get();
      const rootDraft = rootDirty ? rootValues() : null;
      const fields = [meaning.value, note.value, rootField.value, level];
      edit(t, context.textContent, parts, next);
      if (!terms[key(previous)] && !terms[key(t)]) {
        [meaning.value, note.value, rootField.value] = fields;
        if (rootDraft)
          rootDrafts.set(key(cleanTerm(rootField.value)), rootDraft);
        loadRoot();
        types.set(previousTypes);
        capital.checked = previousCapital;
        updateLinks();
        choose(fields[3]);
      }
    };
    row.append(fragments[i], selector, fragments[i + 1]);
    controls.append(row);
  });
  if (linked) {
    const unlink = document.createElement("button");
    unlink.textContent = "Separate on this page";
    unlink.onclick = async () => {
      book.joins = book.joins.filter((j) => j !== linked);
      await persist();
      highlight();
      edit("");
    };
    controls.append(unlink);
  }
}

let selectionParts = [];
const pageIgnored = $("#pageIgnored"),
  ignorePage = $("#ignorePage");
// A joined word can have several highlight rectangles sharing one start.
function occurrenceId(item) {
  return item.start + ":" + key(item.term);
}
function ignoredHere(item) {
  return Boolean(
    book?.ignoredOccurrences?.[book.page]?.includes(occurrenceId(item)),
  );
}
let ignoredSelection;
async function changePageIgnore(term, ignored, parts, example) {
  const currentBook = book,
    page = book.page,
    langCode = lang.value;
  const byPage = (book.ignoredOccurrences ??= {});
  const before = byPage[page] || [];
  const values = new Set(before);
  const id = occurrenceId(parts[0]);
  if (ignored) values.add(id);
  else values.delete(id);
  byPage[page] = [...values];
  if (!(await persist())) {
    byPage[page] = before;
    return;
  }
  if (book !== currentBook || page !== book.page || lang.value !== langCode)
    return;
  highlight();
  edit(term, example, parts);
}
ignorePage.onclick = () =>
  changePageIgnore(word.textContent, true, selectionParts, context.textContent);
$("#restorePage").onclick = () => {
  const { term, parts, example } = ignoredSelection;
  changePageIgnore(term, false, parts, example);
};
function updateLinks() {
  const t = spelling(word.textContent, capital.checked);
  word.textContent = t;
  german(t, lang.value, provider);
  dict.href = "https://en.wiktionary.org/wiki/" + encodeURIComponent(t);
  translate.href =
    "https://translate.google.com/?sl=" +
    lang.value +
    "&tl=" +
    (lang.value === "en" ? "es" : "en") +
    "&text=" +
    encodeURIComponent(t) +
    "&op=translate";
}
capital.onchange = () => {
  updateLinks();
  save.textContent = "Save term";
};
function edit(t, example = "", parts = [], separators) {
  stopVoice();
  const pageWord =
    t &&
    parts.length === 1 &&
    !parts[0].pin &&
    hits.some(
      (h) => h.item.start === parts[0].start && key(h.item.term) === key(t),
    );
  const suppressed = pageWord && ignoredHere(parts[0]);
  pageIgnored.hidden = !suppressed;
  ignorePage.hidden = !pageWord;
  ignoredSelection = suppressed ? { term: t, parts, example } : null;
  if (suppressed) {
    pageIgnored.querySelector("p").textContent =
      "Only this occurrence of “" + t + "” is ignored.";
    $("aside").scrollTop = 0;
    t = "";
    parts = [];
  }
  configureJoin(parts, separators);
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
  if (!t) german("", lang.value, provider);
  panel.hidden = save.hidden = !t;
  $("#emptyTerm").hidden = tip.hidden = Boolean(t);
  if (suppressed) tip.hidden = true;
  if (!t) return;
  const data = terms[key(t)];
  typePanel.hidden = lang.value !== "de";
  types.set(data?.types);
  capital.checked = !!data?.capital;
  word.textContent = t;
  updateLinks();
  meaning.value = data?.translation || "";
  rootField.value = spelling(data?.root || "");
  loadRoot(true);
  renderFamily(t);
  note.value = data?.notes || "";
  choose(data?.status ?? 0);
  remove.hidden = !data;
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
  if (event.target.closest(".readingSpot")) return;
  const point = event.target.closest(".point");
  if (point) return point.item;
  const page = sheet.getBoundingClientRect();
  const x = event.clientX - page.left,
    y = event.clientY - page.top;
  return hits.find(
    (b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom,
  )?.item;
}
let hoveredItem;
function glossPart(parent, name, value = "") {
  const node = document.createElement("div");
  node.className = name;
  node.textContent = value;
  parent.append(node);
  return node;
}
function fillPreview(item) {
  const data = terms[key(item.term)];
  const root = data?.root;
  const forms = (relatives.get(key(root || item.term)) || []).filter(
    (v) => key(v.term) !== key(item.term),
  );
  if (!item.pin && !data && !forms.length) return false;
  preview.replaceChildren();
  const head = glossPart(preview, "glossHead");
  glossPart(head, "glossTerm", spelling(item.term));
  const status = data?.status ?? 0;
  const badge = glossPart(
    head,
    "glossStatus",
    status > 0 && status < 6 ? "Level " + status : statuses[status],
  );
  badge.style.background = colors[status];
  if (data?.translation) glossPart(preview, "glossMeaning", data.translation);
  function showTypes(parent, values) {
    if (!values?.length) return;
    const tags = glossPart(parent, "glossTypes");
    for (const type of values) glossPart(tags, "glossTag", type);
  }
  showTypes(preview, data?.types);
  function section(title) {
    const section = glossPart(preview, "glossSection");
    glossPart(section, "glossLabel", title);
    return section;
  }
  if (data?.notes) glossPart(section("Notes"), "glossNote", data.notes);
  function related(parent, term, meaning) {
    const row = glossPart(parent, "glossRelated");
    glossPart(row, "glossForm", term);
    if (meaning) glossPart(row, "glossDefinition", meaning);
  }
  if (root) {
    const base = terms[key(root)];
    const group = section("Root");
    related(group, spelling(root), base?.translation);
    showTypes(group, base?.types);
  }
  if (forms.length) {
    const group = section("Related forms");
    for (const v of forms.slice(0, 4))
      related(group, spelling(v.term), v.translation);
    if (forms.length > 4)
      glossPart(
        group,
        "glossMore",
        "+" + (forms.length - 4) + " more in the sidebar",
      );
  }
  return true;
}
sheet.addEventListener("pointermove", (event) => {
  if (event.buttons || event.pointerType === "touch") return hidePreview();
  const item = hitAt(event);
  if (!item || (!item.pin && ignoredHere(item))) return hidePreview();
  if (preview.hidden || hoveredItem !== item) {
    hoveredItem = item;
    if (!fillPreview(item)) return hidePreview();
    preview.hidden = false;
  }
  const w = preview.offsetWidth,
    h = preview.offsetHeight;
  const x =
    event.clientX + 16 + w <= innerWidth - 8
      ? event.clientX + 16
      : event.clientX - w - 16;
  const y =
    event.clientY + 18 + h <= innerHeight - 8
      ? event.clientY + 18
      : event.clientY - h - 14;
  preview.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px";
  preview.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + "px";
});
window.addEventListener("resize", hidePreview);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hidePreview();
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
  if (event.shiftKey || event.target.closest(".readingSpot")) return;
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
    const term = cleanTerm(input.value);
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
  rebuildFamilies();
  updateBar();
  indexBooks();
  hits = [];
  sheet.querySelector(".ink")?.remove();
  const ink = document.createElement("div");
  ink.className = "ink";
  ink.setAttribute("aria-hidden", "true");
  const pageBox = sheet.getBoundingClientRect();
  const visible = lights.classList.contains("active");
  const joins = (book.joins || []).filter((j) => j.page === book.page);
  for (const item of pageWords(content, lang.value, terms, joins)) {
    const { status } = item;
    const hiddenHere = ignoredHere(item);
    for (const { start, end } of item.parts || [item]) {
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
          background:
            visible && !hiddenHere && status !== 7
              ? colors[status]
              : "transparent",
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
  const t = cleanTerm(selected);
  if (!t || t.length > 350) return;
  const start = first
    ? first.start + r.startOffset + selected.search(/\S/)
    : undefined;
  edit(
    t,
    sentence(start ?? 0),
    start === undefined ? [] : [{ term: t, start }],
  );
}
document.addEventListener("selectionchange", select);
save.onclick = async () => {
  requestPersistence();
  const term = word.textContent;
  const root = spelling(
    cleanTerm(rootField.value),
    rootDirty ? rootCapital.checked : undefined,
  );
  const rootRecord =
    root && rootDirty && key(root) === rootDraftKey
      ? {
          ...terms[key(root)],
          term: root,
          ...rootValues(),
        }
      : null;
  const visited = new Set([key(term)]);
  for (
    let t = root;
    t;
    t =
      rootRecord && key(t) === key(root) ? rootRecord.root : terms[key(t)]?.root
  ) {
    if (visited.has(key(t))) {
      alert("Choose a different root to avoid a circular link.");
      rootField.focus();
      return;
    }
    visited.add(key(t));
  }
  if (rootRecord) terms[key(root)] = rootRecord;
  const link = draftJoin && { ...draftJoin, term };
  if (link) {
    const overlaps = (j) =>
      j.page === link.page &&
      j.language === link.language &&
      j.ordinal < link.ordinal + link.fragments.length &&
      link.ordinal < j.ordinal + j.fragments.length;
    book.joins = [...(book.joins || []).filter((j) => !overlaps(j)), link];
  }
  terms[key(term)] = {
    capital: capital.checked,
    types: types.get(),
    localJoin: terms[key(term)]?.localJoin ?? Boolean(link),
    root,
    term,
    status: level,
    notes: note.value,
    translation: meaning.value,
    example: context.textContent,
  };
  if (!(await persist()) || word.textContent !== term) return;
  getSelection().removeAllRanges();
  highlight();
  const joined = link && hits.find((h) => h.item.join === link);
  edit(term, context.textContent, joined ? [joined.item] : selectionParts);
  save.textContent = "✓ Saved";
};
for (const field of [meaning, note, rootField])
  field.oninput = () => (save.textContent = "Save term");
remove.onclick = () => {
  if (confirm("Delete this term?")) {
    for (const b of Object.values(books))
      if (b.joins)
        b.joins = b.joins.filter(
          (j) =>
            j.language !== lang.value || key(j.term) !== key(word.textContent),
        );
    delete terms[key(word.textContent)];
    persist();
    highlight();
    edit("");
  }
};
speak.onclick = () => pronounce(word.textContent);
function pronounce(text) {
  playVoice(text, lang.value);
}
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
  const source = await page.getTextContent();
  const runs = readingRuns(source.items);
  const text = new pdf.TextLayer({
    textContentSource: source,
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
  drawSpots();
  content = "";
  nodes = [];
  let previous;
  for (const [i, span] of text.textDivs.entries()) {
    const node = span.firstChild;
    if (!node?.length) continue;
    const box = span.getBoundingClientRect();
    if (previous && !previous.endsWithSpace && !/^\s/.test(node.data)) {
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
    previous = {
      height: box.height,
      left: box.left,
      right: box.right,
      bottom: box.bottom,
      endsWithSpace: /\s$/.test(node.data),
    };
    const start = content.length;
    content += runs[i];
    nodes.push({ node, start, end: content.length });
  }
  tip.textContent = content.trim()
    ? "Click a word. Ctrl-click or ⌘-click to add words, or drag to select a phrase. Blue means new."
    : "No selectable text on this page. A scanned PDF needs OCR.";
  tip.textContent +=
    " Ctrl-right-click for a word point. Ctrl-Shift-right-click for a bookmark.";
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
  finder.rendered(book.page, nodes);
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
    finder.load(doc);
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
  return render();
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
  for (const [k, b] of Object.entries(books)) {
    const row = action(
      b.name + " · " + b.language.toUpperCase() + " · Page " + b.page,
      () => openBook(k),
    );
    row.className = "bookrow";
    const summary = document.createElement("small");
    summary.dataset.book = k;
    row.append(summary);
  }
  updateBar();
  action("+ Open PDF", () => {
    modal.close();
    file.click();
  });
};
function vocabularyImport() {
  const form = document.createElement("details");
  form.id = "importTerms";
  form.innerHTML = `<summary>Import German vocabulary</summary>
 <p>Paste one German word and its English meaning per line. New words start at level 1. You can review conflicting translations before saving.</p>
 <textarea rows="6" aria-label="German and English pairs" placeholder="Haus house&#10;gehen to go"></textarea>
 <div id="translationReview" hidden></div>
 <div class="row"><button class="primary">Import</button><button hidden>Back to paste</button></div>`;
  const input = form.querySelector("textarea"),
    review = form.querySelector("#translationReview"),
    [submit, back] = form.querySelectorAll("button");
  const result = document.createElement("div");
  result.id = "importResult";
  result.setAttribute("role", "status");
  body.append(form, result);

  let choices, lines;
  back.onclick = () => {
    choices = null;
    review.replaceChildren();
    review.hidden = back.hidden = true;
    input.hidden = false;
    submit.textContent = "Import";
    input.focus();
  };
  function prepare() {
    lines = 0;
    choices = new Map();
    const pairs = new Map();
    for (const line of input.value.split(/\r\n?|\n/)) {
      if (!line.trim()) continue;
      lines++;
      const pair = line.trim().match(/^(\S+)\s+(.+)$/u);
      if (!pair) continue;
      const term = cleanTerm(pair[1]).toLocaleLowerCase("de");
      if (!term) continue;
      const k = "de:" + term;
      if (!pairs.has(k)) pairs.set(k, new Set());
      pairs.get(k).add(pair[2]);
    }
    let conflicts = 0;
    for (const [k, translations] of pairs) {
      const saved = terms[k];
      const current = saved?.translation || "";
      translations.delete(current);
      if (!translations.size) continue;
      if (!saved && translations.size === 1) {
        choices.set(k, translations.values().next().value);
        continue;
      }
      const field = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = saved?.term || k.slice(3);
      field.append(legend);
      const group = "translation-" + conflicts++;
      function option(source, value, checked) {
        const label = document.createElement("label");
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = group;
        radio.checked = checked;
        const tag = document.createElement("b");
        tag.textContent = source;
        label.append(radio, tag, value || "(empty)");
        const select = () => choices.set(k, value);
        radio.onchange = select;
        if (checked) select();
        field.append(label);
      }
      if (saved) option("Saved", current, true);
      for (const translation of translations)
        option("Pasted", translation, !choices.has(k));
      const senses = new Set(
        [current, ...translations].flatMap((value) =>
          value
            .split(/\s+\/\s+/u)
            .map((part) => part.trim())
            .filter(Boolean),
        ),
      );
      const combined = [...senses].join(" / ");
      if (
        senses.size > 1 &&
        combined !== current &&
        !translations.has(combined)
      )
        option("Combine", combined, false);
      review.append(field);
    }
    if (!conflicts) return false;
    const title = document.createElement("p");
    title.textContent =
      "Choose a translation or combine meanings for each word. Only the translation changes for existing words.";
    review.prepend(title);
    review.hidden = back.hidden = false;
    input.hidden = true;
    submit.textContent = "Apply import";
    review.scrollTop = 0;
    return true;
  }
  submit.onclick = async () => {
    result.textContent = "";
    if (!choices && prepare()) return;
    const before = new Map();
    let added = 0;
    for (const [k, translation] of choices) {
      const saved = terms[k];
      if (saved && (saved.translation || "") === translation) continue;
      before.set(k, saved);
      if (!saved) added++;
      terms[k] = saved
        ? { ...saved, translation }
        : {
            term: k.slice(3),
            translation,
            status: 1,
            notes: "",
            root: "",
            types: [],
            example: "",
          };
    }
    const updated = before.size - added;
    if (before.size) {
      submit.disabled = back.disabled = true;
      requestPersistence();
      if (!(await persist())) {
        for (const [k, old] of before)
          if (old) terms[k] = old;
          else delete terms[k];
        submit.disabled = back.disabled = false;
        choices = null;
        back.onclick();
        return;
      }
      highlight();
      if (!panel.hidden) {
        const active = key(word.textContent);
        if (
          before.has(active) &&
          meaning.value === (before.get(active)?.translation || "")
        ) {
          meaning.value = terms[active].translation;
          if (!before.get(active) && level === 0) choose(1);
          remove.hidden = false;
        }
        if (before.has(rootDraftKey) && !rootDirty) loadRoot();
        renderFamily(word.textContent);
      }
      vocab.onclick();
    } else back.onclick();
    $("#importResult").textContent =
      "Imported " +
      added +
      " German word" +
      (added === 1 ? "" : "s") +
      (updated ? " · " + updated + " updated" : "") +
      " · " +
      (lines - before.size) +
      " skipped";
  };
}

vocab.onclick = () => {
  const items = Object.entries(terms)
    .filter(([k]) => k.startsWith(lang.value + ":"))
    .map(([, v]) => v);
  show("Vocabulary · " + items.length);
  vocabularyImport();
  const search = document.createElement("input");
  search.placeholder = "Search " + lang.selectedOptions[0].text + " terms";
  body.append(search);
  const rows = items.map((v) =>
    action(
      spelling(v.term) +
        " — " +
        v.translation +
        " · " +
        statuses[v.status] +
        (v.root ? " · Root " + spelling(v.root) : "") +
        (v.types?.length ? " · " + v.types.join(", ") : ""),
      () => {
        modal.close();
        edit(v.term);
      },
    ),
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
