/**
 * Shared presentation vocabulary.
 *
 * The API speaks in SCREAMING_SNAKE_CASE enums. Rendering those raw is the
 * single biggest reason the old UI read as machine output, so every enum
 * that reaches a person is translated here — once — instead of being
 * `.replaceAll("_", " ")`-ed at each call site.
 */

/* Event types -------------------------------------------------------- */

const EVENTS = {
  IDENTITY_MISMATCH: "Someone else on camera",
  LIVENESS_FAILED: "Head-turn check not passed",

  MULTIPLE_PERSONS: "More than one person",
  FACE_NOT_DETECTED: "Face not visible",
  LOOKING_AWAY: "Looking away from the screen",
  PHONE_DETECTED: "Phone visible",
  BOOK_DETECTED: "Book or notes visible",
  CAMERA_DISABLED: "Camera turned off",
  VIRTUAL_CAMERA_SUSPECTED: "May be using a fake camera",
  SILENT_MOUTHING: "Mouthing words silently",

  OTHER_VOICE: "Another voice heard",
  SPEECH_DETECTED: "Someone was talking",
  MIC_DISABLED: "Microphone turned off",

  TAB_SWITCH: "Switched to another tab",
  WINDOW_BLUR: "Left the exam window",
  FULLSCREEN_EXIT: "Left fullscreen",
  MULTIPLE_MONITORS: "Using a second screen",
  COPY: "Copied text",
  PASTE: "Pasted text",
  SCREENSHOT_KEY: "Screenshot key pressed",
  PRINT_ATTEMPT: "Tried to print the page",

  RAPID_ANSWERS: "Unusually fast answers",
};

/** Title-cases an unknown enum rather than showing the raw constant. */
export function humanize(value) {
  if (!value) return "";
  const words = String(value).replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function eventLabel(type) {
  return EVENTS[type] ?? humanize(type);
}

/* Risk ---------------------------------------------------------------- */

/** Mirrors backend/proctoring/scoring.py: HIGH >= 60, MEDIUM >= 30. */
export const RISK_THRESHOLDS = { MEDIUM: 30, HIGH: 60 };
export const RISK_MAX = 100;

/** Quiet blue until something needs a look, then orange, then rust. */
export function riskColorVar(level) {
  if (level === "HIGH") return "var(--rust)";
  if (level === "MEDIUM") return "var(--orange)";
  return "var(--line)";
}

export function riskLabel(level) {
  if (level === "HIGH") return "High";
  if (level === "MEDIUM") return "Medium";
  return "Normal";
}

/* Session status ------------------------------------------------------ */

export function statusLabel(status) {
  switch (status) {
    case "ACTIVE":
      return "Taking it now";
    case "SUBMITTED":
      return "Handed in";
    case "AUTO_SUBMITTED":
      return "Ran out of time";
    case "TERMINATED":
      return "Ended early";
    default:
      return humanize(status);
  }
}

/* Time ---------------------------------------------------------------- */

export function formatClock(iso) {
  if (!iso) return "Unknown";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatDateTime(iso) {
  if (!iso) return "Unknown";
  return new Date(iso).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * "4 min ago" beats a timestamp when the question is "is this happening
 * now?" — which is the only question a live console is answering. The exact
 * time is still available in a tooltip at every call site.
 */
export function formatRelative(iso) {
  if (!iso) return "Unknown";
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours}h ${rest}m ago` : `${hours}h ago`;
  return formatDateTime(iso);
}

/** Durations read better as "1m 20s" than "80 seconds". */
export function formatDuration(seconds) {
  if (seconds == null) return null;
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

/* People -------------------------------------------------------------- */

export function initials(name) {
  if (!name) return "?";
  const parts = String(name).trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join("") || "?";
}

/** Prefers a real name, falls back through the shapes the API returns. */
export function personName(session) {
  return session?.student || session?.student_username || "Unknown student";
}

/* Event metadata ------------------------------------------------------ */

/**
 * Turns an event's metadata blob into short phrases a proctor can read at a
 * glance. Audio is never recorded, so for a voice flag these lines *are* the
 * evidence — the lips verdict is what separates "the student read a question
 * aloud" from "someone else in the room was talking".
 */
export function eventDetails(metadata) {
  if (!metadata || typeof metadata !== "object") return [];
  const out = [];

  if (metadata.lips_check === "moving") {
    out.push("Their lips were moving, so it was probably them");
  } else if (metadata.lips_check === "still") {
    out.push("Their lips were still, so it was probably someone else");
  } else if (metadata.lips_check === "inconclusive") {
    out.push(`We couldn’t see their lips (${metadata.reason || "face not visible"})`);
  }

  if (metadata.jaw_variation != null && metadata.threshold != null) {
    out.push(
      `Jaw movement ${metadata.jaw_variation} vs ${metadata.threshold} needed` +
        (metadata.samples ? `, over ${metadata.samples} frames` : "")
    );
  }

  if (metadata.voiced_ratio != null) {
    out.push(`${Math.round(metadata.voiced_ratio * 100)}% of the audio was voice`);
  }
  if (metadata.sustained_seconds != null) {
    out.push(`Went on for ${metadata.sustained_seconds}s before it was flagged`);
  }

  if (Array.isArray(metadata.signals) && metadata.signals.length > 1) {
    out.push(`Browser said: ${metadata.signals.map(humanize).join(", ")}`);
  }

  if (metadata.direction) out.push(`Looked ${String(metadata.direction).toLowerCase()}`);
  if (metadata.count > 1) out.push(`${metadata.count} times in quick succession`);

  return out;
}
