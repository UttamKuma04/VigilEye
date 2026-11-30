import api from "./api";
import { evidenceUrl } from "./proctor";

/**
 * Evidence frames, fetched once each.
 *
 * These endpoints need the JWT in a header, so a frame cannot be pointed at
 * with <img src> — it has to be pulled as a blob. Without a cache, the
 * timeline's auto-advancing thumbnails re-requested the *same* frames every
 * 800ms per row: on a 27-event session that was ~34 requests a second,
 * indefinitely, which starved everything else on the connection including
 * the proctor's own Confirm/Dismiss calls.
 *
 * Entries are shared across the thumbnails and the full-size viewer, so
 * opening a strip reuses whatever the preview already pulled.
 */
const MAX_ENTRIES = 300;
const cache = new Map(); // id -> { promise, url }

export function loadEvidence(id) {
  const hit = cache.get(id);
  if (hit) {
    // Re-insert to mark it recently used.
    cache.delete(id);
    cache.set(id, hit);
    return hit.promise;
  }

  const entry = { url: null, promise: null };
  entry.promise = api
    .get(evidenceUrl(id), { responseType: "blob" })
    .then((res) => {
      entry.url = URL.createObjectURL(res.data);
      return entry.url;
    })
    .catch(() => null); // a missing frame is not worth failing a page over

  cache.set(id, entry);
  evict();
  return entry.promise;
}

function evict() {
  while (cache.size > MAX_ENTRIES) {
    const [key, value] = cache.entries().next().value;
    cache.delete(key);
    // Releasing the object URL is the point of the cap — without it a long
    // review session accumulates blobs the browser can never reclaim.
    if (value.url) URL.revokeObjectURL(value.url);
  }
}
