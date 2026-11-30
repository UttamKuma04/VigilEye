const MONITOR_CHECK_INTERVAL_MS = 10000;
const VIRTUAL_CAMERA_LABEL_PATTERN = /obs|virtual|manycam|xsplit|snap camera|droidcam/i;

export function startBrowserMonitor(sendEvent) {
  const onVisibility = () => {
    if (document.hidden) sendEvent("TAB_SWITCH");
  };
  const onBlur = () => sendEvent("WINDOW_BLUR");
  const onFocus = () => sendEvent("WINDOW_FOCUS");
  const onCopy = () => sendEvent("COPY");
  const onPaste = () => sendEvent("PASTE");
  const onFullscreen = () => {
    if (!document.fullscreenElement) sendEvent("FULLSCREEN_EXIT");
  };

  // A6 — screenshot hotkeys. Some OS-level shortcuts are intercepted before
  // the browser ever sees them, so this is best-effort, not a guarantee.
  const onKeyUp = (e) => {
    if (e.key === "PrintScreen") sendEvent("SCREENSHOT_KEY");
  };
  const onKeyDown = (e) => {
    const winSnip = e.shiftKey && e.metaKey && e.key.toLowerCase() === "s";
    const macShot = e.shiftKey && e.metaKey && ["3", "4", "5"].includes(e.key);
    if (winSnip || macShot) sendEvent("SCREENSHOT_KEY");
  };

  // A6 — print attempt
  const onBeforePrint = () => sendEvent("PRINT_ATTEMPT");

  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onBlur);
  window.addEventListener("focus", onFocus);
  document.addEventListener("copy", onCopy);
  document.addEventListener("paste", onPaste);
  document.addEventListener("fullscreenchange", onFullscreen);
  document.addEventListener("keyup", onKeyUp);
  document.addEventListener("keydown", onKeyDown);
  window.addEventListener("beforeprint", onBeforePrint);

  // A6 — multiple monitors. Checked on an interval since a student could
  // attach a second monitor mid-exam.
  let monitorIntervalId = null;
  if ("isExtended" in window.screen) {
    const checkMonitors = () => {
      if (window.screen.isExtended) sendEvent("MULTIPLE_MONITORS");
    };
    checkMonitors();
    monitorIntervalId = setInterval(checkMonitors, MONITOR_CHECK_INTERVAL_MS);
  }

  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("focus", onFocus);
    document.removeEventListener("copy", onCopy);
    document.removeEventListener("paste", onPaste);
    document.removeEventListener("fullscreenchange", onFullscreen);
    document.removeEventListener("keyup", onKeyUp);
    document.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("beforeprint", onBeforePrint);
    if (monitorIntervalId) clearInterval(monitorIntervalId);
  };
}

/**
 * A2 — weak, free check: does the active camera's device label look like a
 * virtual-camera tool (OBS, ManyCam, ...)? A determined attacker can rename
 * the device, so this only catches casual attempts — the active liveness
 * challenge is the real defence against a replayed/virtual camera feed.
 */
export async function checkVirtualCamera(stream, sendEvent) {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const trackSettings = stream.getVideoTracks()[0]?.getSettings();
    const cam = devices.find(
      (d) => d.kind === "videoinput" && d.deviceId === trackSettings?.deviceId
    );
    if (cam?.label && VIRTUAL_CAMERA_LABEL_PATTERN.test(cam.label)) {
      sendEvent("VIRTUAL_CAMERA_SUSPECTED");
    }
  } catch {
    // enumerateDevices can fail/be restricted in some contexts — non-fatal
  }
}
