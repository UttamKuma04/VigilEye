class PcmWorklet extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = [];
  }
  process(inputs) {
    const ch = inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        const s = Math.max(-1, Math.min(1, ch[i]));
        this.buffer.push(s < 0 ? s * 0x8000 : s * 0x7fff);
      }
      // 1600 samples = 100 ms at 16 kHz
      if (this.buffer.length >= 1600) {
        const out = Int16Array.from(this.buffer.splice(0, 1600));
        this.port.postMessage(out.buffer, [out.buffer]);
      }
    }
    return true;
  }
}
registerProcessor("pcm-worklet", PcmWorklet);
