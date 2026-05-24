import { Sparkles } from "lucide-react";
import { Topbar, type Crumb } from "./Topbar";

export function Placeholder({
  title,
  blurb,
  bullets,
  breadcrumb,
}: {
  title: string;
  blurb: string;
  bullets: string[];
  breadcrumb?: Crumb[];
}) {
  return (
    <>
      <Topbar
        breadcrumb={
          breadcrumb ?? [
            { label: "Workspace", to: "/app/outbox" },
            { label: title, current: true },
          ]
        }
      />
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10">
        <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-neutral-300 bg-white/60 p-8">
          <div className="flex items-center gap-2 text-[12px] font-medium text-neutral-500">
            <Sparkles className="h-3.5 w-3.5 text-emerald-500" strokeWidth={2} />
            Coming next
          </div>
          <h1 className="mt-2 text-[20px] font-semibold tracking-tight text-neutral-900">
            {title}
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-neutral-600">{blurb}</p>
          <ul className="mt-4 space-y-1.5 text-[12.5px] text-neutral-700">
            {bullets.map((b) => (
              <li key={b} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-neutral-400" />
                {b}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
