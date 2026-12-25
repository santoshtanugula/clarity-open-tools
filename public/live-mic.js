// Hands the microphone's sound to the live interview, in blocks of about 50 ms.
// Runs in the browser's audio thread. It keeps nothing and sends nothing anywhere.
class LiveMic extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = Math.round(sampleRate * 0.05);
    this.block = new Float32Array(this.size);
    this.at = 0;
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i += 1) {
      this.block[this.at] = input[i];
      this.at += 1;
      if (this.at === this.size) {
        this.port.postMessage(this.block, [this.block.buffer]);
        this.block = new Float32Array(this.size);
        this.at = 0;
      }
    }
    return true;
  }
}
registerProcessor("live-mic", LiveMic);
