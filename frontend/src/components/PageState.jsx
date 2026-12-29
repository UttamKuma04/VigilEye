import { CrossCircledIcon } from "@radix-ui/react-icons";
import { Box, Callout, Text } from "@radix-ui/themes";
import Face from "./Face";

export function LoadingPanel({ label = "Loading" }) {
  return (
    <div className="ov-state" data-kind="loading" role="status" aria-busy="true">
      <Face mood="think" />
      <Text size="4">{label}…</Text>
    </div>
  );
}

/** Says what failed in the reader's terms, and what to do if there is something. */
export function ErrorPanel({ title = "Something went wrong", message }) {
  return (
    <Callout.Root color="red" size="2" role="alert">
      <Callout.Icon>
        <CrossCircledIcon />
      </Callout.Icon>
      <Callout.Text>
        <strong>{title}.</strong> {message}
      </Callout.Text>
    </Callout.Root>
  );
}

/** Empty is usually good news here: nothing flagged, nothing to review. */
export function EmptyPanel({ title, message }) {
  return (
    <div className="ov-state">
      <Face mood="happy" />
      <Box>
        <h2 className="ov-title" data-size="s">
          {title}
        </h2>
        <Text as="p" style={{ margin: "4px 0 0", maxWidth: "46ch" }}>
          {message}
        </Text>
      </Box>
    </div>
  );
}
