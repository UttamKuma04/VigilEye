import { Container } from "@radix-ui/themes";
import Edge from "./Edge";
import Face from "./Face";

/**
 * The coloured opening of a page: what this is, in a sentence, and the face
 * where there is someone to greet. Pass `mood` to show it.
 */
export default function PageHero({ title, mood, tone = "blue", size = "3", back, aside, children }) {
  return (
    <div className="ov-hero" data-tone={tone}>
      <Container size={size} px="5">
        {back}
        <div className="ov-hero-row">
          <div className="ov-hero-copy">
            <h1>{title}</h1>
            {children}
          </div>
          {mood && <Face mood={mood} follow className="ov-hero-face" />}
          {aside}
        </div>
      </Container>
      <Edge />
    </div>
  );
}
