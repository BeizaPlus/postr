import {
  Send,
  FileText,
  Clock,
  Inbox,
  Users,
  Building2,
  Tag,
  CircleAlert,
  ChevronDown,
  ChevronRight,
  PanelLeft,
  X,
  BookOpen,
  UserCog,
  Settings as SettingsIcon,
  Plug,
} from "lucide-react";
import { NavLink } from "react-router";
import { useStore } from "../lib/store";
import { useCanEdit } from "../lib/permissions";

export function Sidebar() {
  const emails = useStore((s) => s.emails);
  const activeProjectId = useStore((s) => s.activeProjectId);
  const activeWorkspaceId = useStore((s) => s.activeWorkspaceId);
  const projectsForActiveWorkspace = useStore((s) => s.projectsForActiveWorkspace);
  const queuedCount = useStore((s) => s.queuedCount);
  const unreadInboundCount = useStore((s) => s.unreadInboundCount);
  const sidebarCollapsed = useStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const projects = projectsForActiveWorkspace();
  const wsEmails = emails.filter((e) => e.workspaceId === activeWorkspaceId);

  const drafts = wsEmails.filter((e) => e.status === "draft").length;
  const queued = queuedCount(activeProjectId);
  const failed = wsEmails.filter(
    (e) => e.status === "failed" || e.status === "bounced"
  ).length;

  const collapsed = sidebarCollapsed;
  const unread = unreadInboundCount();
  const canEdit = useCanEdit();

  return (
    <>
      {/* Mobile backdrop */}
      {!collapsed && (
        <div
          className="fixed inset-0 z-40 bg-black/20 lg:hidden"
          onClick={toggleSidebar}
        />
      )}

      {/* Mobile floating toggle */}
      {collapsed && (
        <button
          onClick={toggleSidebar}
          aria-label="Open sidebar"
          className="fixed left-3 top-3 z-50 rounded-lg border border-neutral-200 bg-white p-2 text-neutral-600 shadow-sm hover:bg-neutral-50 lg:hidden"
        >
          <PanelLeft className="h-4 w-4" strokeWidth={1.75} />
        </button>
      )}

      {/* Sidebar */}
      <aside
        className={`
          flex shrink-0 flex-col border-r border-neutral-200 bg-white transition-all duration-150

          /* Mobile: fixed overlay, slides in/out */
          max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:transition-transform max-lg:duration-200
          ${collapsed ? "max-lg:-translate-x-full" : "max-lg:translate-x-0"}

          /* Desktop: inline, collapsible width */
          lg:relative lg:translate-x-0
          ${collapsed ? "lg:w-[60px]" : "lg:w-[240px]"}
        `}
      >
        <div
          className={`flex items-center pt-5 pb-4 ${
            collapsed ? "justify-center px-2" : "justify-between px-5"
          }`}
        >
          {!collapsed && <div className="text-[20px] font-semibold tracking-tight">postr</div>}
          <button
            onClick={toggleSidebar}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 ${collapsed && "max-lg:hidden"}`}
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          {/* Close button on mobile */}
          {!collapsed && (
            <button
              onClick={toggleSidebar}
              aria-label="Close sidebar"
              className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 lg:hidden"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <nav
          className={`flex-1 overflow-y-auto pb-3 text-[13px] ${collapsed ? "px-2" : "px-3"}`}
        >
          <Group label="Workspace" collapsed={collapsed}>
            <Item to="/app/inbox" icon={Inbox} label="Inbox" badge={unread > 0 ? String(unread) : undefined} collapsed={collapsed} />
            <Item to="/app/outbox" icon={Send} label="Outbox" collapsed={collapsed} />
            {canEdit && (
              <Item to="/app/compose" icon={FileText} label="Compose" collapsed={collapsed} />
            )}
            <Item
              to="/app/queue"
              icon={Clock}
              label="Queue"
              badge={queued > 0 ? String(queued) : undefined}
              collapsed={collapsed}
            />
            <Item
              to="/app/outbox?status=draft"
              icon={Inbox}
              label="Drafts"
              badge={drafts > 0 ? String(drafts) : undefined}
              collapsed={collapsed}
            />
            {failed > 0 && (
              <Item
                to="/app/outbox?status=failed"
                icon={CircleAlert}
                label="Failed"
                badge={String(failed)}
                badgeTone="red"
                collapsed={collapsed}
              />
            )}
          </Group>

          <Group label="Audience" collapsed={collapsed}>
            <Item to="/app/contacts" icon={Users} label="Contacts" expandable collapsed={collapsed} />
            <Item
              to="/app/projects"
              icon={Building2}
              label="Projects"
              count={String(projects.length)}
              expandable
              collapsed={collapsed}
            />
            <Item to="/app/templates" icon={BookOpen} label="Templates" collapsed={collapsed} />
            <Item to="/app/contacts#segments" icon={Tag} label="Segments" collapsed={collapsed} />
          </Group>

          <Group label="Settings" collapsed={collapsed}>
            <Item to="/app/settings" icon={UserCog} label="Account" collapsed={collapsed} />
            <Item
              to="/app/settings/team"
              icon={Users}
              label="Team"
              collapsed={collapsed}
            />
            <Item
              to="/app/settings/integrations"
              icon={Plug}
              label="Integrations"
              collapsed={collapsed}
            />
            <Item
              to="/app/settings/preferences"
              icon={SettingsIcon}
              label="Preferences"
              collapsed={collapsed}
            />
          </Group>
        </nav>
      </aside>
    </>
  );
}

function Group({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      {collapsed ? (
        <div className="mx-1 my-2 h-px bg-neutral-100" />
      ) : (
        <div className="mb-1 flex items-center gap-1 px-2 py-1 text-[12px] font-medium text-neutral-700">
          <ChevronDown className="h-3 w-3" strokeWidth={2.25} />
          {label}
        </div>
      )}
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function Item({
  to,
  icon: Icon,
  label,
  badge,
  badgeTone = "neutral",
  count,
  expandable,
  collapsed,
}: {
  to: string;
  icon: any;
  label: string;
  badge?: string;
  badgeTone?: "neutral" | "red" | "amber";
  count?: string;
  expandable?: boolean;
  collapsed: boolean;
}) {
  const badgeCls =
    badgeTone === "red"
      ? "bg-rose-500 text-white"
      : badgeTone === "amber"
      ? "bg-amber-500 text-white"
      : "bg-neutral-200 text-neutral-700";

  if (collapsed) {
    return (
      <NavLink
        to={to}
        end={to === "/app/outbox"}
        title={label}
        className={({ isActive }) =>
          `group relative flex items-center justify-center rounded-lg p-2 ${
            isActive
              ? "bg-neutral-100 text-neutral-900"
              : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
          }`
        }
      >
        <Icon className="h-4 w-4" strokeWidth={1.75} />
        {badge && (
          <span
            className={`absolute -right-0.5 -top-0.5 rounded-full px-1 text-[9px] font-semibold leading-[14px] ${badgeCls}`}
          >
            {badge}
          </span>
        )}
      </NavLink>
    );
  }

  return (
    <NavLink
      to={to}
      end={to === "/app/outbox"}
      onClick={() => {
        /* close mobile sidebar after navigation */
        const store = useStore.getState();
        if (!store.sidebarCollapsed && window.innerWidth < 1024) {
          store.toggleSidebar();
        }
      }}
      className={({ isActive }) =>
        `group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left ${
          isActive
            ? "bg-neutral-100 text-neutral-900"
            : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
        }`
      }
    >
      {expandable ? (
        <ChevronRight className="h-3 w-3 shrink-0 text-neutral-400" strokeWidth={2.25} />
      ) : (
        <span className="w-3" />
      )}
      <Icon className="h-4 w-4 shrink-0 text-neutral-500" strokeWidth={1.75} />
      <span className="flex-1 truncate">{label}</span>
      {badge && (
        <span className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ${badgeCls}`}>
          {badge}
        </span>
      )}
      {count && (
        <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10.5px] font-medium text-neutral-600">
          {count}
        </span>
      )}
    </NavLink>
  );
}
