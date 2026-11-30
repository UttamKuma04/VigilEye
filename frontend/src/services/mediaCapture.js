const NORMAL_FPS = 1;

/**
 * Captures frames at a normal rate (1/s) by default, but can be boosted to
 * a higher fps for a short window (A1 lips-check, A2 liveness challenge)
 * and automatically reverts afterward. Returns a controller, not a raw
 * interval id, since the interval itself can change over time.
 */
export function startFrameCapture(videoEl, socket) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");

  let intervalId = null;
  let revertTimeoutId = null;

  function sendFrame() {
    if (!socket.isOpen) return;
    ctx.drawImage(videoEl, 0, 0, 640, 480);
    canvas.toBlob(
      async (blob) => {
        if (!blob) return;
        const jpeg = new Uint8Array(await blob.arrayBuffer());
        const msg = new Uint8Array(jpeg.length + 1);
        msg[0] = 0x01; // video frame
        msg.set(jpeg, 1);
        socket.sendBinary(msg);
      },
      "image/jpeg",
      0.7
    );
  }

  function setFps(fps) {
    if (intervalId) clearInterval(intervalId);
    intervalId = setInterval(sendFrame, 1000 / fps);
  }

  setFps(NORMAL_FPS);

  return {
    boost(fps, seconds) {
      if (revertTimeoutId) clearTimeout(revertTimeoutId);
      setFps(fps);
      revertTimeoutId = setTimeout(() => {
        setFps(NORMAL_FPS);
        revertTimeoutId = null;
      }, seconds * 1000);
    },
    stop() {
      if (intervalId) clearInterval(intervalId);
      if (revertTimeoutId) clearTimeout(revertTimeoutId);
    },
  };
}

export async function startAudioCapture(stream, socket) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  await ctx.audioWorklet.addModule("/pcm-worklet.js");
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "pcm-worklet");
  node.port.onmessage = (e) => {
    if (!socket.isOpen) return;
    const pcm = new Uint8Array(e.data);
    const msg = new Uint8Array(pcm.length + 1);
    msg[0] = 0x02; // audio chunk
    msg.set(pcm, 1);
    socket.sendBinary(msg);
  };
  source.connect(node);
  return ctx;
}
