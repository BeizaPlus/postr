import { useParams, Navigate } from "react-router";
import { Composer } from "../components/Composer";
import { Topbar } from "../components/Topbar";
import { useStore } from "../lib/store";

export function meta() {
  return [{ title: "Edit message — Postr" }];
}

export default function ComposeEdit() {
  const { id } = useParams();
  const email = useStore((s) => s.emails.find((e) => e.id === id));

  if (!email) return <Navigate to="/app/outbox" replace />;

  return (
    <>
      <Topbar
        breadcrumb={[
          { label: "Workspace", to: "/app/outbox" },
          { label: "Outbox", to: "/app/outbox" },
          { label: "Edit message", current: true },
        ]}
      />
      <Composer mode="edit" existing={email} />
    </>
  );
}
