import { Callout, Flex } from "@radix-ui/themes";

/**
 * Silent while everything works. The server warns about a dead camera only
 * once, so a lasting problem has to stay visible here.
 */
export default function StatusAlerts({ camera, microphone, connected }) {
  const problems = [];
  if (camera && camera !== "OK") problems.push("We’re not getting a picture from your camera");
  if (microphone && microphone !== "OK") problems.push("We’re not getting sound from your microphone");
  if (connected === false) problems.push("Lost the connection to your proctor. Reconnecting now");

  if (problems.length === 0) return null;
  return (
    <Callout.Root color="red" size="1" role="status">
      <Flex direction="column" gap="1">
        {problems.map((text) => (
          <Callout.Text key={text}>{text}.</Callout.Text>
        ))}
      </Flex>
    </Callout.Root>
  );
}
