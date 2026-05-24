import { useState } from "react";
import { Clock, Globe, Save, Ban } from "lucide-react";
import { Topbar } from "../components/Topbar";
import { Select } from "../components/Select";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";

const TIMEZONES = [
  "Africa/Lagos",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Africa/Nairobi",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Moscow",
  "Pacific/Auckland",
  "UTC",
];

export function meta() {
  return [{ title: "Preferences — Postr" }];
}

export default function Preferences() {
  const activeWorkspace = useStore((s) => s.activeWorkspace);
  const updateWorkspace = useStore((s) => s.updateWorkspace);
  const workspace = activeWorkspace();

  const [timezone, setTimezone] = useState(workspace?.timezone ?? "UTC");
  const [quietStart, setQuietStart] = useState(
    workspace?.quietHoursStart?.toString() ?? ""
  );
  const [quietEnd, setQuietEnd] = useState(
    workspace?.quietHoursEnd?.toString() ?? ""
  );
  const [dailyCap, setDailyCap] = useState(
    workspace?.dailySendCap?.toString() ?? ""
  );
  const [saved, setSaved] = useState(false);

  if (!workspace) {
    return (
      <>
        <Topbar
          breadcrumb={[
            { label: "Workspace", to: "/app/outbox" },
            { label: "Settings", to: "/app/settings" },
            { label: "Preferences", current: true },
          ]}
        />
        <div className="flex flex-1 items-center justify-center text-[13px] text-neutral-500">
          No workspace selected.
        </div>
      </>
    );
  }

  function save() {
    if (!workspace) return;
    updateWorkspace(workspace.id, {
      timezone,
      quietHoursStart: quietStart ? Number(quietStart) : undefined,
      quietHoursEnd: quietEnd ? Number(quietEnd) : undefined,
      dailySendCap: dailyCap ? Number(dailyCap) : undefined,
    });
    toast.success({ title: "Preferences saved" });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Settings", to: "/app/settings" },
          { label: "Preferences", current: true },
        ]}
      />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[760px] space-y-4">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <header className="mb-4 flex items-center gap-2">
              <Globe className="h-4 w-4 text-neutral-500" strokeWidth={1.75} />
              <h2 className="text-[14px] font-semibold text-neutral-900">
                Timezone
              </h2>
            </header>
            <p className="mb-3 text-[12px] text-neutral-500">
              Used for posting slot resolution and quiet hours.
            </p>
            <Select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg px-3 py-2"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </Select>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <header className="mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-neutral-500" strokeWidth={1.75} />
              <h2 className="text-[14px] font-semibold text-neutral-900">
                Quiet hours
              </h2>
            </header>
            <p className="mb-3 text-[12px] text-neutral-500">
              Sends outside these hours will warn you. Queued items skip slots
              that fall inside this window.
            </p>
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-neutral-500">
                  Start hour
                </label>
                <Select
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                  className="w-full rounded-lg px-3 py-2"
                >
                  <option value="">None</option>
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {h.toString().padStart(2, "0")}:00
                    </option>
                  ))}
                </Select>
              </div>
              <span className="mt-6 text-neutral-400">→</span>
              <div className="flex-1">
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-neutral-500">
                  End hour
                </label>
                <Select
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                  className="w-full rounded-lg px-3 py-2"
                >
                  <option value="">None</option>
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {h.toString().padStart(2, "0")}:00
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <header className="mb-4 flex items-center gap-2">
              <Ban className="h-4 w-4 text-neutral-500" strokeWidth={1.75} />
              <h2 className="text-[14px] font-semibold text-neutral-900">
                Daily send cap
              </h2>
            </header>
            <p className="mb-3 text-[12px] text-neutral-500">
              Maximum emails per day across all projects. Leave empty for no
              limit.
            </p>
            <input
              type="number"
              min="0"
              value={dailyCap}
              onChange={(e) => setDailyCap(e.target.value)}
              placeholder="No limit"
              className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-[13px] focus:outline-none"
            />
          </section>

          <div className="flex justify-end">
            <button
              onClick={save}
              className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-neutral-800"
            >
              <Save className="h-3.5 w-3.5" strokeWidth={2} />
              {saved ? "Saved" : "Save preferences"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
