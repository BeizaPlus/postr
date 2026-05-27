import { type RouteConfig, route, layout, index } from "@react-router/dev/routes";

export default [
  index("routes/index.tsx"),
  // Anonymous-only screens. /login and /auth/callback handle their own
  // "already signed in → bounce" logic.
  route("login", "routes/login.tsx"),
  route("auth/callback", "routes/auth.callback.tsx"),
  // Invite redemption. Lives outside both layouts: the invitee has a session
  // (after magic-link) but no workspace membership yet, so app-layout would
  // bounce them to /onboarding before we get a chance to redeem.
  route("invite/accept", "routes/invite.accept.tsx"),
  // Session-required, workspace-NOT-required.
  layout("routes/onboarding-layout.tsx", [
    route("onboarding", "routes/onboarding.tsx"),
    route("onboarding/connect-resend", "routes/onboarding.connect-resend.tsx"),
  ]),
  // Session-required AND workspace-required.
  layout("routes/app-layout.tsx", [
    route("app/outbox", "routes/outbox.tsx"),
    route("app/inbox", "routes/inbox.tsx"),
    route("app/compose", "routes/compose.tsx"),
    route("app/compose/:id", "routes/compose.edit.tsx"),
    route("app/queue", "routes/placeholder.queue.tsx"),
    route("app/templates", "routes/templates.tsx"),
    route("app/projects", "routes/projects.tsx"),
    route("app/projects/:id", "routes/projects.id.tsx"),
    route("app/contacts", "routes/contacts.tsx"),
    route("app/settings", "routes/settings.account.tsx"),
    route("app/settings/team", "routes/settings.team.tsx"),
    route("app/settings/integrations", "routes/settings.integrations.tsx"),
    route("app/settings/preferences", "routes/settings.preferences.tsx"),
  ]),
] satisfies RouteConfig;
