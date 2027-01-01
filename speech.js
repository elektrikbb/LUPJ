const status = (message) => {
  const label =
    document.querySelector("#trainer[open] #practiceVoice") ||
    document.querySelector("#voiceStatus");
  label.hidden = !message;
  label.textContent = message;
};
let engine,
  audio,
  source,
  revision = 0;
export function stopVoice() {
  revision++;
  source?.stop();
  source = null;
  window.speechSynthesis?.cancel();
  status("");
}
function device(text, language) {
  if (!window.speechSynthesis) return status("No device voice available.");
  const u = new SpeechSynthesisUtterance(text);
  u.lang = language === "de" ? "de-DE" : language;
  const voices = speechSynthesis
    .getVoices()
    .filter((v) => v.localService && v.lang.split("-")[0] === language);
  if (language === "de" && !voices.length)
    return status("German voice unavailable · Try again online");
  u.voice =
    voices.find((v) => /natural|premium|enhanced/i.test(v.name)) ||
    voices[0] ||
    null;
  u.onerror = (e) => {
    if (!["interrupted", "canceled"].includes(e.error))
      status("No device voice available.");
  };
  speechSynthesis.speak(u);
}
export async function playVoice(text, language) {
  stopVoice();
  if (!text.trim()) return;
  if (language !== "de" || text.length > 300) return device(text, language);
  const id = revision;
  function fallback(error) {
    console.warn("Local voice unavailable", error);
    engine?.terminate();
    engine = null;
    if (id === revision) {
      status("Thorsten unavailable · Using device voice");
      device(text, language);
    }
  }
  try {
    audio ??= new AudioContext();
    await audio.resume();
    if (id !== revision) return;
    status(engine ? "Preparing audio…" : "Loading German voice…");
    engine ??= new Worker(new URL("./voice-worker.js", import.meta.url), {
      type: "module",
    });
    engine.onerror = fallback;
    engine.onmessage = ({ data }) => {
      if (data.id !== revision) return;
      if (data.error) return fallback(data.error);
      if (data.status) return status(data.status);
      const buffer = audio.createBuffer(1, data.samples.length, data.rate);
      buffer.copyToChannel(data.samples, 0);
      source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      source.onended = () => {
        if (id === revision) status("");
      };
      status("Thorsten · Local neural voice");
      source.start();
    };
    engine.postMessage({
      id,
      text,
      url: new URL("thorsten-fd270eb3.onnx", document.baseURI).href,
    });
  } catch (error) {
    fallback(error);
  }
}

export function unloadVoice() {
  stopVoice();
  engine?.terminate();
  engine = null;
  audio?.close();
  audio = null;
}
