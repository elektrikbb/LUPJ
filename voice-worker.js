import runtime from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
import * as ort from "onnxruntime-web/wasm";
import wasm from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";
import { initialize, setVoice, getPhonemes } from "espeak-phonemizer";
import speechWasm from "./node_modules/espeak-phonemizer/dist/wasm/espeak-ng.wasm?url";
import data from "./node_modules/espeak-phonemizer/dist/data/data.data?url";
import manifest from "./node_modules/espeak-phonemizer/dist/data/manifest.json";
import { get, set, createStore } from "idb-keyval";
import config from "./thorsten.json";
const absolute = (path) => new URL(path, self.location.href).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { mjs: absolute(runtime), wasm: absolute(wasm) };
let ready, latest;
async function load(url) {
  const key = "thorsten-fd270eb3";
  const store = createStore("lupj-voices", "models");
  let bytes = await get(key, store).catch(() => null);
  if (!bytes) {
    postMessage({ id: latest, status: "Downloading German voice · 63 MB…" });
    const response = await fetch(url);
    if (!response.ok) throw Error(response.status);
    bytes = new Uint8Array(await response.arrayBuffer());
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (
      Array.from(digest, (v) => v.toString(16).padStart(2, "0")).join("") !==
      "fd270eb3d1ebf91d763f8a0f949b1b1bebdfefaea18c3aaf8577dd34536e064f"
    )
      throw Error("Invalid voice file");
    await set(key, bytes, store).catch(console.warn);
  }
  await initialize({
    wasm: absolute(speechWasm),
    manifest,
    data: absolute(data),
  });
  await setVoice("de");
  return ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
}
self.onmessage = async ({ data: { id, text, url } }) => {
  latest = id;
  try {
    const session = await (ready ??= load(url));
    if (id !== latest) return;
    const map = config.phoneme_id_map;
    const ids = [...map["^"], ...map["_"]];
    for (const { phonemes, terminator } of getPhonemes(text)) {
      for (const symbol of (phonemes + (terminator || "")).normalize("NFD")) {
        if (map[symbol]) ids.push(...map[symbol], ...map["_"]);
      }
    }
    ids.push(...map["$"]);
    const { noise_scale, length_scale, noise_w } = config.inference;
    const { output } = await session.run({
      input: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [
        1,
        ids.length,
      ]),
      input_lengths: new ort.Tensor(
        "int64",
        BigInt64Array.of(BigInt(ids.length)),
        [1],
      ),
      scales: new ort.Tensor(
        "float32",
        Float32Array.of(noise_scale, length_scale, noise_w),
        [3],
      ),
    });
    const samples = output.data;
    postMessage({ id, samples, rate: config.audio.sample_rate }, [
      samples.buffer,
    ]);
  } catch (e) {
    postMessage({ id, error: String(e) });
  }
};
