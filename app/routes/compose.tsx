import { Navigate } from "react-router";
import { Composer } from "../components/Composer";
import { Topbar } from "../components/Topbar";
import { useCanEdit } from "../lib/permissions";

export function meta() {
  return [{ title: "Compose — Postr" }];
}

export default function Compose() {
  // Viewers shouldn't reach the composer — bounce them to the outbox so the
  // URL bar can't be used as a back door past the sidebar gating.
  const canEdit = useCanEdit();
  if (!canEdit) return <Navigate to="/app/outbox" replace />;

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Compose", current: true },
        ]}
      />
      <Composer mode="create" />
    </>
  );
}
