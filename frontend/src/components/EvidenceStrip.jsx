import { Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { evidenceUrl } from "../services/proctor";
import AuthImage from "./AuthImage";

const ADVANCE_MS = 800;

/**
 * A4 — a short flip-book of frames around the moment an event opened,
 * rather than a single screenshot. Auto-advances through the strip so the
 * proctor can see what happened just before and after without clicking.
 */
export default function EvidenceStrip({ evidenceIds }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (evidenceIds.length < 2) return;
    const id = setInterval(() => setI((prev) => (prev + 1) % evidenceIds.length), ADVANCE_MS);
    return () => clearInterval(id);
  }, [evidenceIds.length]);

  if (evidenceIds.length === 0) {
    return (
      <Text size="1" color="gray">
        —
      </Text>
    );
  }

  return (
    <div className="vg-evidence">
      <AuthImage
        src={evidenceUrl(evidenceIds[i])}
        alt={`Evidence frame ${i + 1} of ${evidenceIds.length}`}
        className="vg-evidence-frame"
      />
      {evidenceIds.length > 1 && (
        <span className="vg-evidence-count">
          {i + 1}/{evidenceIds.length}
        </span>
      )}
    </div>
  );
}
