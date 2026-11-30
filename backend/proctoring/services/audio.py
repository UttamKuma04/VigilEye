import webrtcvad

FRAME_BYTES = 960  # 30 ms of 16-bit mono PCM at 16 kHz


class AudioService:
    def __init__(self, aggressiveness):
        self.vad = webrtcvad.Vad(aggressiveness)

    def speech_frames(self, pcm_bytes, leftover=b""):
        data = leftover + pcm_bytes
        n = len(data) // FRAME_BYTES
        speech = sum(
            self.vad.is_speech(data[i * FRAME_BYTES:(i + 1) * FRAME_BYTES], 16000)
            for i in range(n)
        )
        return speech, n, data[n * FRAME_BYTES:]
