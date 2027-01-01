import { Rnnoise } from "@shiguredo/rnnoise-wasm";

let model;
self.onmessage = async ({ data: input }) => {
  try {
    model ??= await Rnnoise.load();
    const state = model.createDenoiseState();
    try {
      const size = model.frameSize;
      const frame = new Float32Array(size);
      const output = new Float32Array(input.length);
      let first = input.length,
        last = 0,
        consecutive = 0,
        longest = 0,
        peak = 0;
      // RNNoise takes 10 ms of 48 kHz audio in signed 16-bit PCM units.
      // Flush with silence to preserve final consonants across the overlap window.
      for (let offset = 0; offset < input.length + 2 * size; offset += size) {
        for (let i = 0; i < size; i++)
          frame[i] = (input[offset + i] || 0) * 32767;
        const probability = state.processFrame(frame);
        consecutive = probability >= 0.55 ? consecutive + 1 : 0;
        longest = Math.max(consecutive, longest);
        if (probability >= 0.35) {
          first = Math.min(first, offset);
          last = offset;
        }
        const start = offset - 2 * size;
        if (start < 0) continue;
        for (let i = 0; i < size && start + i < input.length; i++) {
          // Retain some original sound during speech to protect fricatives.
          const dry = probability > 0.15 ? 0.25 : 0.04;
          output[start + i] =
            ((1 - dry) * frame[i]) / 32768 + dry * input[start + i];
          peak = Math.max(peak, Math.abs(output[start + i]));
        }
      }
      // Require sustained speech rather than a transient such as a key press.
      if (longest < 6 || peak < 0.003) return postMessage({ quiet: true });
      const gain = Math.min(5, 0.85 / peak);
      for (let i = 0; i < output.length; i++) output[i] *= gain;
      // Give Whisper a margin around the voice for quieter consonants.
      const from = Math.max(0, first - 22 * size),
        to = Math.min(output.length, last + 25 * size);
      postMessage({ output, from, to }, [output.buffer]);
    } finally {
      state.destroy();
    }
  } catch (error) {
    postMessage({ error: String(error) });
  }
};
