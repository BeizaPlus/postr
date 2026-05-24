import { ChevronDown } from "lucide-react";
import { Link } from "react-router";
import { useStore } from "../lib/store";
import { Select } from "./Select";

export interface Crumb {
  label: string;
  to?: string;
  current?: boolean;
}

export function Topbar({ breadcrumb }: { breadcrumb: Crumb[] }) {
  const projectsForActiveWorkspace = useStore((s) => s.projectsForActiveWorkspace);
  const activeProjectId = useStore((s) => s.activeProjectId);
  const setActiveProject = useStore((s) => s.setActiveProject);
  const projects = projectsForActiveWorkspace();
  const active = projects.find((p) => p.id === activeProjectId);

  return (
    <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 sm:px-6 pt-4 pb-4">
      <div className="flex items-center justify-center gap-3 text-[13px] text-neutral-500 lg:justify-start">
        {breadcrumb.map((b, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <span className="text-neutral-300">/</span>}
            {b.to && !b.current ? (
              <Link
                to={b.to}
                className="rounded px-1 -mx-1 hover:bg-neutral-100 hover:text-neutral-900"
              >
                {b.label}
              </Link>
            ) : (
              <span className={b.current ? "font-medium text-neutral-900" : ""}>{b.label}</span>
            )}
          </span>
        ))}
        <span className="ml-3 h-4 w-px bg-neutral-200" />
        <div className="relative">
          <Select
            value={activeProjectId}
            onChange={(e) => setActiveProject(e.target.value)}
            className="appearance-none rounded-lg py-1.5 pr-7 pl-2.5 text-[12.5px] font-medium text-neutral-800"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <ChevronDown
            className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-neutral-400"
            strokeWidth={2.25}
          />
        </div>
        {active && (
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: active.color }}
            title={active.timezone}
          />
        )}
      </div>
    </header>
  );
}
