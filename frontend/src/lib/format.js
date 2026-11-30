/**
 * Shared presentation vocabulary.
 *
 * The API speaks in SCREAMING_SNAKE_CASE enums. Rendering those raw is the
 * single biggest reason the old UI read as machine output, so every enum
 * that reaches a person is translated here — once — instead of being
 * `.replaceAll("_", " ")`-ed at each call site.
 */

/* Event types -------------------------------------------------------- */

/**
 * Each flag gets a plain-language label and a *channel*: which sensor
 * noticed it. Channel matters more than severity when triaging, because
 * flags clustered in one channel usually mean that channel is having a bad
 * time (backlit room, noisy hall) while flags spread across channels are
 * the ones worth a proctor's attention.
 */
const EVENTS = {
  IDENTITY_MISMATCH: ["Different person in frame", "identity"],
  LIVENESS_FAILED: ["Liveness check failed", "identity"],

  MULTIPLE_PERSONS: ["More than one person visible", "vision"],
  FACE_NOT_DETECTED: ["Face not visible", "vision"],
  LOOKING_AWAY: ["Looking away from the screen", "vision"],
  PHONE_DETECTED: ["Phone visible", "vision"],
  BOOK_DETECTED: ["Book or notes visible", "vision"],
  CAMERA_DISABLED: ["Camera turned off", "vision"],
  VIRTUAL_CAMERA_SUSPECTED: ["Virtual camera suspected", "vision"],
  SILENT_MOUTHING: ["Mouthing words silently", "vision"],

  OTHER_VOICE: ["Another voice heard", "audio"],
  SPEECH_DETECTED: ["Speech detected", "audio"],
  MIC_DISABLED: ["Microphone turned off", "audio"],

  TAB_SWITCH: ["Switched to another tab", "browser"],
  WINDOW_BLUR: ["Left the exam window", "browser"],
  FULLSCREEN_EXIT: ["Left fullscreen", "browser"],
  MULTIPLE_MONITORS: ["Second screen detected", "browser"],
  COPY: ["Copied text", "browser"],
  PASTE: ["Pasted text", "browser"],
  SCREENSHOT_KEY: ["Screenshot key pressed", "browser"],
  PRINT_ATTEMPT: ["Tried to print the page", "browser"],

  RAPID_ANSWERS: ["Unusually fast answers", "behaviour"],
};

/** Title-cases an unknown enum rather than showing the raw constant. */
export function humanize(value) {
  if (!value) return "";
  const words = String(value).replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function eventLabel(type) {
  return EVENTS[type]?.[0] ?? humanize(type);
}

export function eventChannel(type) {
  return EVENTS[type]?.[1] ?? "other";
}

export const CHANNEL_LABELS = {
  identity: "Identity",
  vision: "Camera",
  audio: "Audio",
  browser: "Browser",
  behaviour: "Answer pattern",
  other: "Other",
};

/* Risk ---------------------------------------------------------------- */

/** Mirrors backend/proctoring/scoring.py: HIGH >= 60, MEDIUM >= 30. */
export const RISK_THRESHOLDS = { MEDIUM: 30, HIGH: 60 };
export const RISK_MAX = 100;

/**
 * Severity is expressed as intensity within one hue, not as a change of hue.
 *
 * A gray/amber/red traffic light is the default dashboard idiom and it has
 * two problems: the amber tier reads as decorative rather than meaningful,
 * and three competing hues make a dense table look busy before any data is
 * in it. One hue at two strengths keeps "worth a look" and "deal with this"
 * clearly apart while the table stays monochrome until something is wrong.
 *
 * NORMAL is deliberately gray, not green. A triage list works by letting the
 * eye skip everything that needs no attention — painting two thirds of the
 * table green defeats that, and green also overclaims ("verified honest")
 * about a score that only means "nothing flagged yet".
 */
export function riskTone(level) {
  if (level === "HIGH" || level === "MEDIUM") return "red";
  return "gray";
}

/** Badge/text weight for a level: medium whispers, high speaks. */
export function riskVariant(level) {
  return level === "HIGH" ? "solid" : "soft";
}

/** Meter tick colour. The step carries the severity, the hue stays put. */
export function riskColorVar(level) {
  if (level === "HIGH") return "var(--red-10)";
  if (level === "MEDIUM") return "var(--red-8)";
  return "var(--gray-8)";
}

export function riskLabel(level) {
  if (level === "HIGH") return "High";
  if (level === "MEDIUM") return "Medium";
  return "Normal";
}

/* Session status ------------------------------------------------------ */

export function statusTone(status) {
  switch (status) {
    case "ACTIVE":
      return "jade";
    case "AUTO_SUBMITTED":
      // A timed-out paper is a fact about the clock, not a warning about
      // the student. Colouring it drew the eye to the wrong rows.
      return "gray";
    case "TERMINATED":
      return "red";
    default:
      return "gray";
  }
}

export function statusLabel(status) {
  switch (status) {
    case "ACTIVE":
      return "In progress";
    case "SUBMITTED":
      return "Submitted";
    case "AUTO_SUBMITTED":
      return "Timed out";
    case "TERMINATED":
      return "Terminated";
    default:
      return humanize(status);
  }
}

/* Review status ------------------------------------------------------- */

export function reviewTone(status) {
  if (status === "CONFIRMED") return "red";
  return "gray";
}

/* Time ---------------------------------------------------------------- */

export function formatClock(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatDateTime(iso) {
  if (!iso) return "—";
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
  if (!iso) return "—";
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
    out.push("Their lips were moving — the voice is most likely theirs");
  } else if (metadata.lips_check === "still") {
    out.push("Their lips were still — the voice likely came from someone else");
  } else if (metadata.lips_check === "inconclusive") {
    out.push(`No lip reading possible (${metadata.reason || "face not visible"})`);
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
    out.push(`Sustained for ${metadata.sustained_seconds}s before flagging`);
  }

  if (Array.isArray(metadata.signals) && metadata.signals.length > 1) {
    out.push(`Browser reported: ${metadata.signals.map(humanize).join(", ")}`);
  }

  if (metadata.direction) out.push(`Looked ${String(metadata.direction).toLowerCase()}`);
  if (metadata.count > 1) out.push(`${metadata.count} times in quick succession`);

  return out;
}
