import { env, pipeline } from "@huggingface/transformers";
import { createStore, get, set } from "idb-keyval";
import mjs from "./node_modules/@huggingface/transformers/node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.mjs?url";
import wasm from "./node_modules/@huggingface/transformers/node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm?url";
const absolute = (x) => new URL(x, self.location.href).href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = { mjs: absolute(mjs), wasm: absolute(wasm) };
env.allowLocalModels = false;
env.remotePathTemplate = "{model}/";
env.useCustomCache = true;
const store = createStore("lupj-whisper-tiny-v1", "files");
env.customCache = {
  async match(key) {
    const bytes = await get(key, store).catch(() => null);
    if (bytes) return new Response(bytes);
  },
  async put(key, response) {
    await set(key, await response.arrayBuffer(), store).catch(console.warn);
  },
};
let recognize;
self.onmessage = async ({ data: { samples, base } }) => {
  try {
    env.remoteHost = base;
    recognize ??= await pipeline("automatic-speech-recognition", "whisper", {
      device: "wasm",
      dtype: "q8",
    });
    postMessage({ ready: true });
    const result = await recognize(samples, {
      language: "german",
      task: "transcribe",
      max_new_tokens: 32,
    });
    postMessage({ text: result.text.trim() });
  } catch (e) {
    console.error(e);
    postMessage({ error: String(e) });
  }
};
