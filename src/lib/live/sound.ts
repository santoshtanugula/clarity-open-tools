/** Small sums on sound: its level, a lower sample rate, and a WAV file as base64. */

export const HEAR_RATE = 16_000;

export function levelOf(block: Float32Array): number {
  let sum = 0;
  for (const sample of block) sum += sample * sample;
  return block.length ? Math.sqrt(sum / block.length) : 0;
}

/** Lowers the sample rate by averaging, which is plenty for speech. */
export function toHearRate(block: Float32Array, rate: number): Float32Array {
  if (rate <= HEAR_RATE) return block;
  const step = rate / HEAR_RATE;
  const out = new Float32Array(Math.floor(block.length / step));
  for (let i = 0; i < out.length; i += 1) {
    const from = Math.floor(i * step);
    const to = Math.min(block.length, Math.max(from + 1, Math.floor((i + 1) * step)));
    let sum = 0;
    for (let j = from; j < to; j += 1) sum += block[j] ?? 0;
    out[i] = sum / (to - from);
  }
  return out;
}

/** The blocks as one 16-bit mono WAV file. */
export function wavOf(blocks: readonly Float32Array[], rate: number): Uint8Array {
  const samples = blocks.reduce((sum, block) => sum + block.length, 0);
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const label = (at: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(at + i, text.charCodeAt(i));
  };
  label(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  label(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  label(36, "data");
  view.setUint32(40, samples * 2, true);
  let at = 44;
  for (const block of blocks) {
    for (const sample of block) {
      view.setInt16(at, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
      at += 2;
    }
  }
  return bytes;
}

export function base64Of(bytes: Uint8Array): string {
  let text = "";
  // In pieces, because a long list of arguments is too much for some browsers.
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
