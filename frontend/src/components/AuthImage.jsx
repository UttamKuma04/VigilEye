import { ImageIcon } from "@radix-ui/react-icons";
import { Flex, Skeleton, Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import api from "../services/api";

/**
 * Images served by protected endpoints (snapshot, evidence) require the JWT
 * in an Authorization header, so a plain <img src> can't be used — fetch as
 * a blob and render that instead.
 */
export default function AuthImage({ src, alt, className, refreshKey }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url;
    let cancelled = false;
    setFailed(false);

    api
      .get(src, { responseType: "blob" })
      .then((res) => {
        if (cancelled) return;
        url = URL.createObjectURL(res.data);
        setBlobUrl(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, refreshKey]);

  // A snapshot that has not arrived yet and one that will never arrive are
  // different things to a proctor, so they look different: a skeleton keeps
  // the slot warm, the placeholder says the frame is genuinely missing.
  if (failed) {
    return (
      <Flex
        align="center"
        justify="center"
        direction="column"
        gap="1"
        className={className}
        style={{
          aspectRatio: "4 / 3",
          background: "var(--gray-3)",
          borderRadius: "var(--radius-2)",
          color: "var(--gray-9)",
        }}
      >
        <ImageIcon />
        <Text size="1" color="gray">
          No frame
        </Text>
      </Flex>
    );
  }

  if (!blobUrl) {
    return (
      <Skeleton
        className={className}
        style={{ aspectRatio: "4 / 3", borderRadius: "var(--radius-2)" }}
      />
    );
  }

  return <img src={blobUrl} alt={alt} className={className} />;
}
