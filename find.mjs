import { readingRuns } from "./words.mjs";
const $ = (s) => document.querySelector(s);
export function setupFind({ navigate, desk, sheet, modal }) {
  const bar = $("#findBar"),
    toggle = $("#findToggle"),
    input = $("#query"),
    status = $("#findStatus"),
    whole = $("#whole"),
    prev = $("#findPrev"),
    next = $("#findNext");
  let pdf,
    cache = [],
    page = 0,
    spans = [],
    results = [],
    active = -1,
    generation = 0,
    timer,
    skipped = 0;
  function reset() {
    clearTimeout(timer);
    generation++;
    results = [];
    active = -1;
    skipped = 0;
    prev.disabled = next.disabled = true;
    status.textContent = "";
    sheet.querySelector(".matches")?.remove();
  }
  function close() {
    reset();
    bar.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }
  function open() {
    bar.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    input.focus();
    input.select();
    if (input.value && !results.length) schedule();
  }
  function report() {
    prev.disabled = next.disabled = !results.length;
    status.textContent =
      (results.length ? active + 1 + " / " + results.length : "No matches") +
      (skipped ? " · " + skipped + " skipped" : "");
  }
  function draw(scroll = false) {
    sheet.querySelector(".matches")?.remove();
    if (!results.length) return;
    const layer = document.createElement("div");
    layer.className = "matches";
    layer.setAttribute("aria-hidden", "true");
    const box = sheet.getBoundingClientRect();
    let cursor = 0;
    for (const match of results) {
      if (match.page !== page) continue;
      while (cursor < spans.length && spans[cursor].end <= match.start)
        cursor++;
      const first = spans[cursor];
      let last = cursor;
      while (last < spans.length && spans[last].end < match.end) last++;
      if (!first || !spans[last]) continue;
      const range = new Range();
      range.setStart(first.node, match.start - first.start);
      range.setEnd(spans[last].node, match.end - spans[last].start);
      for (const rect of range.getClientRects()) {
        if (!rect.width || !rect.height) continue;
        const mark = document.createElement("i");
        if (match === results[active]) mark.className = "current";
        Object.assign(mark.style, {
          left: rect.left - box.left + "px",
          top: rect.top - box.top + "px",
          width: rect.width + "px",
          height: rect.height + "px",
        });
        layer.append(mark);
      }
    }
    sheet.append(layer);
    const target = layer.querySelector(".current");
    if (scroll && target) {
      const r = target.getBoundingClientRect(),
        d = desk.getBoundingClientRect();
      desk.scrollBy(
        r.left + r.width / 2 - d.left - d.width / 2,
        r.top + r.height / 2 - d.top - d.height / 2,
      );
    }
  }
  function jump(index) {
    if (!results.length) return;
    active = (index + results.length) % results.length;
    report();
    const dest = results[active].page;
    if (page === dest) draw(true);
    else navigate(dest);
  }
  async function search(token) {
    const query = input.value.trim();
    if (!query || !pdf) return;
    const literal = query
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\s+/g, "\\s+");
    const pattern = new RegExp(
      whole.checked
        ? "(?<![\\p{L}\\p{N}\\p{M}])" + literal + "(?![\\p{L}\\p{N}\\p{M}])"
        : literal,
      "giu",
    );
    const found = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      if (token !== generation) return;
      if (!cache[n]) {
        status.textContent = "Searching " + n + "/" + pdf.numPages;
        try {
          const { items } = await (await pdf.getPage(n)).getTextContent();
          if (token !== generation) return;
          // Keep line breaks searchable without counting them in text-layer offsets.
          let text = "";
          const breaks = [];
          const runs = readingRuns(items);
          for (const [i, item] of items.entries()) {
            text += runs[i];
            if (item.hasEOL) {
              breaks.push(text.length);
              text += "\n";
            }
          }
          cache[n] = { text, breaks };
        } catch {
          if (token !== generation) return;
          skipped++;
          continue;
        }
      }
      const { text, breaks } = cache[n];
      let line = 0;
      for (const m of text.matchAll(pattern)) {
        while (breaks[line] < m.index) line++;
        const start = m.index - line,
          end = m.index + m[0].length;
        while (breaks[line] < end) line++;
        found.push({ page: n, start, end: end - line });
      }
      if (n % 40 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    if (token !== generation) return;
    results = found;
    if (!found.length) {
      report();
      return;
    }
    const first = found.findIndex((m) => m.page >= page);
    jump(first === -1 ? 0 : first);
  }
  function schedule() {
    reset();
    if (input.value.trim()) {
      status.textContent = "Searching…";
      const token = generation;
      timer = setTimeout(() => search(token), 230);
    }
  }
  toggle.onclick = () => (bar.hidden ? open() : close());
  $("#findClose").onclick = () => {
    close();
    toggle.focus();
  };
  input.oninput = whole.onchange = schedule;
  prev.onclick = () => jump(active - 1);
  next.onclick = () => jump(active + 1);
  input.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      jump(active + (e.shiftKey ? -1 : 1));
    }
  };
  document.addEventListener("keydown", (e) => {
    if (modal.open) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
      e.preventDefault();
      open();
    } else if (e.key === "Escape" && !bar.hidden) {
      close();
      toggle.focus();
    }
  });
  return {
    load(doc) {
      close();
      pdf = doc;
      cache = [];
      page = 0;
      input.value = "";
    },
    rendered(number, nodes) {
      page = number;
      let offset = 0;
      spans = nodes.map(({ node }) => ({
        node,
        start: offset,
        end: (offset += node.length),
      }));
      draw(true);
    },
  };
}
