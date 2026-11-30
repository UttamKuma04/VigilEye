import { useEffect, useRef } from "react";

/**
 * The shared camera surface. `reticle` draws the viewfinder brackets, and
 * the CSS mirrors the preview so students see themselves the right way
 * round — the frames captured off this element are untouched.
 */
export default function CameraPreview({ stream, reticle = true, children }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="vg-video-frame" data-reticle={reticle}>
      <video ref={videoRef} autoPlay playsInline muted className="vg-video" />
      {children}
    </div>
  );
}
