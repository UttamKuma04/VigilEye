import { wsBaseUrl } from "./api";

const MAX_BACKOFF_MS = 10000;

/**
 * A reconnecting WebSocket for the exam session channel. JSON messages sent
 * while disconnected are queued in memory and flushed on reconnect; binary
 * frames (video/audio) are dropped while disconnected since sending stale
 * media is pointless.
 */
export class ExamSocket {
  constructor({ sessionId, token, onMessage, onStatusChange }) {
    this.sessionId = sessionId;
    this.token = token;
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
    this.queue = [];
    this.closedByUser = false;
    this.backoff = 1000;
    this.ws = null;
    this._connect();
  }

  _connect() {
    const url = `${wsBaseUrl()}/ws/exam/${this.sessionId}/?token=${this.token}`;
    this.ws = new WebSocket(url);
    this.ws.binaryType = "arraybuffer";

    this.ws.onopen = () => {
      this.backoff = 1000;
      this.onStatusChange?.("CONNECTED");
      this._flushQueue();
    };

    this.ws.onmessage = (event) => {
      if (typeof event.data === "string") {
        try {
          this.onMessage?.(JSON.parse(event.data));
        } catch {
          // ignore malformed message
        }
      }
    };

    this.ws.onclose = () => {
      this.onStatusChange?.("DISCONNECTED");
      if (!this.closedByUser) {
        setTimeout(() => this._connect(), this.backoff);
        this.backoff = Math.min(this.backoff * 2, MAX_BACKOFF_MS);
      }
    };

    this.ws.onerror = () => {
      this.ws.close();
    };
  }

  get isOpen() {
    return this.ws && this.ws.readyState === WebSocket.OPEN;
  }

  sendBinary(bytes) {
    if (this.isOpen) this.ws.send(bytes);
  }

  sendJson(obj) {
    if (this.isOpen) {
      this.ws.send(JSON.stringify(obj));
    } else {
      this.queue.push(obj);
    }
  }

  _flushQueue() {
    while (this.queue.length && this.isOpen) {
      this.ws.send(JSON.stringify(this.queue.shift()));
    }
  }

  close() {
    this.closedByUser = true;
    this.ws?.close();
  }
}

/** A reconnecting, listen-only WebSocket for the proctor dashboard. */
export class ProctorSocket {
  constructor({ token, onMessage, onStatusChange }) {
    this.token = token;
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
    this.closedByUser = false;
    this.backoff = 1000;
    this._connect();
  }

  _connect() {
    const url = `${wsBaseUrl()}/ws/proctor/?token=${this.token}`;
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.backoff = 1000;
      this.onStatusChange?.("CONNECTED");
    };

    this.ws.onmessage = (event) => {
      try {
        this.onMessage?.(JSON.parse(event.data));
      } catch {
        // ignore malformed message
      }
    };

    this.ws.onclose = () => {
      this.onStatusChange?.("DISCONNECTED");
      if (!this.closedByUser) {
        setTimeout(() => this._connect(), this.backoff);
        this.backoff = Math.min(this.backoff * 2, MAX_BACKOFF_MS);
      }
    };

    this.ws.onerror = () => {
      this.ws.close();
    };
  }

  close() {
    this.closedByUser = true;
    this.ws?.close();
  }
}
