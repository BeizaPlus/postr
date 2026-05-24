import { Composer } from "../components/Composer";
import { Topbar } from "../components/Topbar";

export function meta() {
  return [{ title: "Compose — Postr" }];
}

export default function Compose() {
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
