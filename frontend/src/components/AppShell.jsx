import { ExitIcon } from "@radix-ui/react-icons";
import {
  Avatar,
  Box,
  Container,
  Flex,
  IconButton,
  Separator,
  Text,
  Tooltip,
} from "@radix-ui/themes";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { initials } from "../lib/format";
import Logo from "./Logo";

/**
 * Every working page used to hand-roll its own `<header>`, which is why no
 * two of them lined up. There is now exactly one page chrome, and pages
 * only supply what is actually theirs: an eyebrow, and optional actions.
 */
export default function AppShell({
  eyebrow,
  actions,
  size = "3",
  showIdentity = true,
  fill = false,
  children,
}) {
  const { user, logout } = useAuth();

  return (
    <Box className="vg-shell" data-fill={fill || undefined}>
      <Box asChild>
        <header className="vg-topbar">
          <Container size="4" px="5">
            <Flex align="center" justify="between" gap="3" height="60px">
              <Flex align="center" gap="3" minWidth="0">
                <Link
                  to="/"
                  aria-label="VigilEye home"
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <Logo />
                </Link>
                {eyebrow && (
                  <>
                    <Separator orientation="vertical" size="1" />
                    <Text size="2" color="gray" truncate>
                      {eyebrow}
                    </Text>
                  </>
                )}
              </Flex>

              <Flex align="center" gap="3" flexShrink="0">
                {actions}
                {showIdentity && user?.role === "STUDENT" && (
                  <Flex asChild gap="1">
                    <nav aria-label="Main">
                      <NavLink to="/student" className="vg-navlink">
                        Exams
                      </NavLink>
                      <NavLink to="/interviews" className="vg-navlink">
                        Interviews
                      </NavLink>
                    </nav>
                  </Flex>
                )}
                {showIdentity && user && (
                  <>
                    <Flex align="center" gap="2" display={{ initial: "none", sm: "flex" }}>
                      <Avatar
                        size="1"
                        radius="full"
                        fallback={initials(user.full_name || user.username)}
                        color="indigo"
                        variant="soft"
                      />
                      <Box>
                        <Text as="div" size="2" weight="medium" style={{ lineHeight: 1.2 }}>
                          {user.full_name || user.username}
                        </Text>
                        <Text as="div" size="1" color="gray" style={{ lineHeight: 1.2 }}>
                          {user.role === "PROCTOR" ? "Proctor" : "Student"}
                        </Text>
                      </Box>
                    </Flex>
                    <Tooltip content="Sign out">
                      <IconButton
                        size="2"
                        variant="soft"
                        color="gray"
                        onClick={logout}
                        aria-label="Sign out"
                      >
                        <ExitIcon />
                      </IconButton>
                    </Tooltip>
                  </>
                )}
              </Flex>
            </Flex>
          </Container>
        </header>
      </Box>

      <Box asChild flexGrow="1">
        <main>
          {/* `fill` is for workspaces that manage their own scrolling. */}
          {fill ? (
            children
          ) : (
            <Container size={size} px="5" py="6">
              {children}
            </Container>
          )}
        </main>
      </Box>
    </Box>
  );
}

/**
 * Single-focus pages — sign in, register, a finished result. One decision
 * on screen, centred, with the accent wash behind it so the card has
 * somewhere to sit. No topbar: there is nothing to navigate to yet.
 */
export function FocusLayout({ children, width = "400px", footer }) {
  return (
    <Flex
      className="vg-shell"
      data-ground="focus"
      align="center"
      justify="center"
      direction="column"
      gap="5"
      p="5"
    >
      <Box width="100%" style={{ maxWidth: width }}>
        <Flex direction="column" align="center" gap="5">
          <Logo size={34} />
          {children}
        </Flex>
      </Box>
      {footer}
    </Flex>
  );
}

/**
 * A page-level heading block. Kept here so the type scale and the spacing
 * under a title are decided once.
 */
export function PageHeading({ title, description, actions, badge }) {
  return (
    <Flex align="start" justify="between" gap="4" mb="5" wrap="wrap">
      <Box style={{ minWidth: 0 }}>
        <Flex align="center" gap="2" mb={description ? "1" : "0"}>
          <Text as="div" size="6" weight="bold" style={{ letterSpacing: "-0.02em" }}>
            {title}
          </Text>
          {badge}
        </Flex>
        {description && (
          <Text as="p" size="2" color="gray" style={{ margin: 0, maxWidth: "62ch" }}>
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

/** Soft back link, used above detail-page headings. */
export function BackLink({ to, children }) {
  return (
    <Text size="2" mb="3" as="div">
      <Link to={to} style={{ color: "var(--accent-11)", textDecoration: "none" }}>
        ← {children}
      </Link>
    </Text>
  );
}
