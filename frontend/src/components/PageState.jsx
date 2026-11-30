import { CrossCircledIcon, ReloadIcon } from "@radix-ui/react-icons";
import {
  Box,
  Button,
  Callout,
  Card,
  Flex,
  Skeleton,
  Text,
  VisuallyHidden,
} from "@radix-ui/themes";

/**
 * Loading, error and empty are three quarters of what anyone actually sees
 * in a monitoring product, and "Loading..." as bare body text was the
 * clearest tell that nobody had designed them. These three cover all of it.
 */

/**
 * Skeletons rather than a spinner: the shape of what is coming appears
 * immediately, so the page does not jump when real content lands.
 */
export function LoadingPanel({ label = "Loading", lines = 3 }) {
  return (
    <Card size="3" role="status" aria-busy="true">
      <VisuallyHidden>{label}</VisuallyHidden>
      <Flex direction="column" gap="3">
        <Skeleton height="20px" width="38%" />
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton
            key={i}
            height="12px"
            width={i === lines - 1 ? "55%" : "100%"}
          />
        ))}
      </Flex>
    </Card>
  );
}

/** Table-shaped loading, so rows do not pop in at a different height. */
export function LoadingRows({ rows = 4, columns = 6, label = "Loading" }) {
  return (
    <Box role="status" aria-busy="true">
      <VisuallyHidden>{label}</VisuallyHidden>
      <Flex direction="column" gap="3">
        {Array.from({ length: rows }).map((_, r) => (
          <Flex key={r} gap="3" align="center">
            {Array.from({ length: columns }).map((_, c) => (
              <Skeleton key={c} height="14px" style={{ flex: c === 0 ? 2 : 1 }} />
            ))}
          </Flex>
        ))}
      </Flex>
    </Box>
  );
}

/**
 * An error the user can act on. Every message passed here should say what
 * failed in the user's terms; the retry affordance is optional because not
 * every failure is retryable.
 */
export function ErrorPanel({ title = "Something went wrong", message, onRetry }) {
  return (
    <Callout.Root color="red" variant="surface" size="2">
      <Callout.Icon>
        <CrossCircledIcon />
      </Callout.Icon>
      <Flex direction="column" gap="3" align="start" width="100%">
        <Box>
          <Text as="div" size="2" weight="bold" mb="1">
            {title}
          </Text>
          {message && (
            <Callout.Text size="2" color="gray">
              {message}
            </Callout.Text>
          )}
        </Box>
        {onRetry && (
          <Button size="1" variant="soft" color="red" onClick={onRetry}>
            <ReloadIcon /> Try again
          </Button>
        )}
      </Flex>
    </Callout.Root>
  );
}

/**
 * Empty is usually good news in this product — nothing flagged, nothing to
 * review — so it is styled as a calm statement, not a missing-data warning.
 */
export function EmptyPanel({ icon, title, message, children }) {
  return (
    <Card size="3">
      <Flex direction="column" align="center" gap="3" py="6" px="4">
        {icon && (
          <Flex
            align="center"
            justify="center"
            style={{
              width: "2.75rem",
              height: "2.75rem",
              borderRadius: "50%",
              background: "var(--gray-a3)",
              color: "var(--gray-11)",
            }}
          >
            {icon}
          </Flex>
        )}
        <Box style={{ textAlign: "center", maxWidth: "46ch" }}>
          <Text as="div" size="3" weight="medium" mb="1">
            {title}
          </Text>
          {message && (
            <Text as="p" size="2" color="gray" style={{ margin: 0 }}>
              {message}
            </Text>
          )}
        </Box>
        {children}
      </Flex>
    </Card>
  );
}
