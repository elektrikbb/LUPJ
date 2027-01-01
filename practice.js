import { get, set } from "idb-keyval";
import { playVoice, stopVoice, unloadVoice } from "./speech.js";
const byId = (id) => document.getElementById(id);
const normalize = (t) =>
  t
    .normalize("NFC")
    .toLocaleLowerCase("de")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const dialog = byId("trainer");
export async function openPractice(terms, books, bookCounts, statuses) {
  const [
    book,
    skill,
    kind,
    record,
    replay,
    listen,
    back,
    next,
    feedback,
    history,
  ] = [
    "sourceBook",
    "skill",
    "kind",
    "record",
    "replay",
    "listen",
    "backCard",
    "nextCard",
    "feedback",
    "history",
  ].map(byId);
  const entries = Object.entries(terms).filter(
    ([key, v]) => key.startsWith("de:") && v.status !== 7,
  );
  const results = (await get("practice:de:v1")) || {};
  book.replaceChildren(new Option("All German vocabulary", ""));
  for (const [id, b] of Object.entries(books))
    if (b.language === "de") book.add(new Option(b.name, id));
  skill.replaceChildren(new Option("Any level", ""));
  statuses
    .slice(0, 7)
    .forEach((s, i) =>
      skill.add(new Option(i > 0 && i < 6 ? "Level " + s : s, i)),
    );
  kind.replaceChildren(new Option("All types", ""));
  for (const type of [
    ...new Set(entries.flatMap(([, v]) => v.types || [])),
  ].sort())
    kind.add(new Option(type, type));
  let cards,
    index,
    worker,
    suppressor,
    recorder,
    stream,
    timer,
    clip,
    player,
    context,
    version = 0,
    wait;
  function stopMic() {
    clearTimeout(timer);
    if (recorder?.state === "recording") recorder.stop();
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    record.classList.remove("live");
  }
  function stopAudio() {
    stopVoice();
    player?.stop();
    player = null;
  }
  function clean() {
    version++;
    clearTimeout(wait);
    stopMic();
    stopAudio();
    clip = null;
    recorder = null;
    suppressor?.terminate();
    suppressor = null;
    worker?.terminate();
    worker = null;
    unloadVoice();
    context?.close();
    context = null;
  }
  dialog.onclose = clean;
  byId("exitPractice").onclick = () => dialog.close();
  function busy(value) {
    for (const el of [book, skill, kind, listen, record]) el.disabled = value;
    back.disabled = next.disabled = value || cards.length < 2;
    replay.disabled = value || !clip;
  }
  function stats() {
    const r = results[cards[index]?.[0]];
    history.textContent = r
      ? r.matches + " / " + r.attempts + " word matches"
      : cards.length
        ? "No attempts yet"
        : "";
  }
  function show(i) {
    stopAudio();
    clip = null;
    index = i;
    busy(false);
    const entry = cards[index]?.[1];
    byId("position").textContent = entry
      ? "WORD " + (index + 1) + " / " + cards.length
      : "";
    byId("promptTerm").textContent = entry
      ? entry.capital
        ? entry.term.charAt(0).toUpperCase() + entry.term.slice(1)
        : entry.term.toLowerCase()
      : "No words yet";
    byId("glossary").textContent = entry
      ? entry.translation
      : entries.length
        ? "Try another filter or save German words from this book."
        : "Save German words in the reader or import them under Vocabulary.";
    byId("tools").hidden = !entry;
    feedback.textContent = "";
    record.textContent = "Record";
    stats();
  }
  function filter() {
    clearTimeout(wait);
    const counts = book.value
      ? bookCounts(book.value, books[book.value])
      : null;
    cards = entries.filter(
      ([key, v]) =>
        (!book.value || counts?.get(key.slice(3)) > 0) &&
        (!skill.value || v.status === Number(skill.value)) &&
        (!kind.value || v.types?.includes(kind.value)),
    );
    show(0);
    if (book.value && !counts) {
      byId("glossary").textContent = "Counting book words…";
      wait = setTimeout(filter, 1200);
    }
  }
  book.onchange = kind.onchange = skill.onchange = filter;
  next.onclick = () => show((index + 1) % cards.length);
  back.onclick = () => show((index + cards.length - 1) % cards.length);
  listen.onclick = () => {
    stopAudio();
    playVoice(byId("promptTerm").textContent, "de");
  };
  replay.onclick = () => {
    stopAudio();
    context.resume();
    player = context.createBufferSource();
    player.buffer = clip;
    player.connect(context.destination);
    player.start();
  };
  function fail(message) {
    stopMic();
    busy(false);
    record.textContent = "Retry";
    feedback.textContent = message;
  }
  function isolate(audio, turn) {
    feedback.textContent = "Reducing background noise…";
    suppressor ??= new Worker(new URL("./noise-worker.js", import.meta.url), {
      type: "module",
    });
    function failed() {
      suppressor?.terminate();
      suppressor = null;
      fail("Noise filter unavailable. Reconnect and retry.");
    }
    suppressor.onerror = failed;
    suppressor.onmessage = async ({ data }) => {
      if (turn !== version) return;
      if (data.error) return failed();
      if (data.quiet)
        return fail(
          "No clear speech detected. Try closer to the mic. Attempt not counted.",
        );
      try {
        const cleaned = context.createBuffer(1, data.output.length, 48000);
        cleaned.copyToChannel(data.output, 0);
        // Replay the full-band result and resample a separate copy for Whisper.
        const offline = new OfflineAudioContext(
          1,
          Math.ceil(cleaned.length / 3),
          16000,
        );
        const source = offline.createBufferSource();
        source.buffer = cleaned;
        source.connect(offline.destination);
        source.start();
        const mono = await offline.startRendering();
        if (turn !== version) return;
        clip = cleaned;
        recognize(mono.getChannelData(0).slice(data.from / 3, data.to / 3));
      } catch {
        if (turn === version) fail("Could not process audio. Try again.");
      }
    };
    const input = audio.getChannelData(0).slice(0, 240000);
    suppressor.postMessage(input, [input.buffer]);
  }
  function recognize(samples) {
    feedback.textContent = worker
      ? "Listening back…"
      : "Loading local recognition · First download ~42 MB…";
    worker ??= new Worker(new URL("./recognize.js", import.meta.url), {
      type: "module",
    });
    function error() {
      worker?.terminate();
      worker = null;
      fail("Recognition unavailable. Check your connection and retry.");
    }
    worker.onerror = error;
    worker.onmessage = async ({ data }) => {
      if (data.error) return error();
      if (data.ready) {
        feedback.textContent = "Checking your recording…";
        return;
      }
      const [key, v] = cards[index];
      const heard = normalize(data.text);
      if (!heard) return fail("No words detected. Try again.");
      const match = heard === normalize(v.term);
      feedback.textContent =
        (match ? "Word match" : "Try again") + " · Heard “" + data.text + "”";
      const score = (results[key] ??= { matches: 0, attempts: 0 });
      score.attempts++;
      if (match) score.matches++;
      stats();
      busy(false);
      record.textContent = "Retry";
      await set("practice:de:v1", results).catch(
        () => (history.textContent = "Could not save practice history"),
      );
    };
    worker.postMessage({ samples, base: new URL(".", document.baseURI).href }, [
      samples.buffer,
    ]);
  }
  record.onclick = async () => {
    if (recorder?.state === "recording") {
      stopMic();
      busy(true);
      return;
    }
    const turn = ++version;
    stopAudio();
    clip = null;
    busy(true);
    feedback.textContent = "Waiting for microphone…";
    try {
      context ??= new AudioContext({ sampleRate: 48000 });
      await context.resume();
      if (turn !== version) return;
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          voiceIsolation: true,
        },
      });
      if (turn !== version) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mic;
      recorder = new MediaRecorder(mic);
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        if (turn !== version) return;
        recorder = null;
        stopMic();
        busy(true);
        record.textContent = "Checking…";
        try {
          const audio = await context.decodeAudioData(
            await new Blob(chunks).arrayBuffer(),
          );
          if (turn !== version) return;
          if (audio.duration < 0.3) return fail("Too short. Try again.");
          isolate(audio, turn);
        } catch {
          if (turn === version) fail("Could not process recording. Try again.");
        }
      };
      recorder.start();
      record.disabled = false;
      record.classList.add("live");
      record.textContent = "Stop";
      feedback.textContent = "Recording · Stops after 5 seconds";
      timer = setTimeout(() => {
        stopMic();
        busy(true);
      }, 5000);
    } catch {
      if (turn === version)
        fail("Microphone unavailable. Allow microphone access and retry.");
    }
  };
  dialog.showModal();
  filter();
}
