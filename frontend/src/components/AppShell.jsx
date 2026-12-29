import { ExitIcon } from "@radix-ui/react-icons";
import { Avatar, Box, Container, Flex, IconButton, Text, Tooltip } from "@radix-ui/themes";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { initials } from "../lib/format";
import Face from "./Face";
import Logo from "./Logo";

/**
 * The frame around every signed-in page. `hero` is a full-width PageHero;
 * pages without one start with a PageHeading instead. `fill` is for
 * workspaces that manage their own scrolling.
 */
export default function AppShell({
  title,
  actions,
  hero,
  size = "3",
  showIdentity = true,
  fill = false,
  children,
}) {
  const { user, logout } = useAuth();
  const name = user?.full_name || user?.username;

  return (
    <Box className="vg-shell" data-fill={fill || undefined}>
      <header className="vg-topbar">
        <Container size="4" px="5">
          <Flex align="center" justify="between" gap="3" height="66px">
            <Flex align="center" gap="4" minWidth="0">
              <Link to="/" aria-label="OvynAI home" style={{ display: "flex", flex: "none" }}>
                <Logo height={36} />
              </Link>
              {title && (
                <Text size="2" weight="medium" truncate className="vg-topbar-title">
                  {title}
                </Text>
              )}
            </Flex>

            <Flex align="center" gap="3" flexShrink="0">
              {actions}
              {showIdentity && user?.role === "STUDENT" && (
                <nav aria-label="Main">
                  <NavLink to="/student" className="vg-navlink">
                    Exams
                  </NavLink>
                  <NavLink to="/interviews" className="vg-navlink">
                    Interviews
                  </NavLink>
                </nav>
              )}
              {showIdentity && user && (
                <>
                  <Flex align="center" gap="2" display={{ initial: "none", sm: "flex" }}>
                    <Avatar size="1" radius="full" fallback={initials(name)} variant="solid" />
                    <Text size="2" weight="medium">
                      {name}
                    </Text>
                  </Flex>
                  <Tooltip content="Sign out">
                    <IconButton size="2" variant="soft" onClick={logout} aria-label="Sign out">
                      <ExitIcon />
                    </IconButton>
                  </Tooltip>
                </>
              )}
            </Flex>
          </Flex>
        </Container>
      </header>

      {hero}
      <Box asChild flexGrow="1">
        <main>
          {fill ? (
            children
          ) : (
            <Container size={size} px="5" pt="5" pb="8">
              {children}
            </Container>
          )}
        </main>
      </Box>
    </Box>
  );
}

/**
 * Signing in, signing up, a finished exam: one thing to do, with the face
 * and a few words beside it.
 */
export function FocusLayout({ line, mood = "happy", tone = "blue", children, footer }) {
  return (
    <div className="ov-split">
      <aside className="ov-split-art" data-tone={tone}>
        <Face mood={mood} follow />
        <p>{line}</p>
      </aside>
      <main className="ov-split-main">
        <Link to="/" aria-label="OvynAI home">
          <Logo height={46} />
        </Link>
        {children}
        {footer}
      </main>
    </div>
  );
}

/** The opening of a working page that does not need a coloured hero. */
export function PageHeading({ title, description, actions, badge }) {
  return (
    <Flex align="start" justify="between" gap="4" mb="5" wrap="wrap">
      <Box minWidth="0">
        <Flex align="center" gap="3" wrap="wrap">
          <h1 className="ov-title" data-size="l">
            {title}
          </h1>
          {badge}
        </Flex>
        {description && (
          <Text as="p" size="3" style={{ margin: "8px 0 0", maxWidth: "60ch" }}>
            {description}
          </Text>
        )}
      </Box>
      {actions && (
        <Flex align="center" gap="2" flexShrink="0">
          {actions}
        </Flex>
      )}
    </Flex>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="ov-back">
      ← {children}
    </Link>
  );
}
