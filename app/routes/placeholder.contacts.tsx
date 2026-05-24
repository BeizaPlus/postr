import { Placeholder } from "../components/Placeholder";
export default function P() {
  return (
    <Placeholder
      title="Contacts"
      blurb="People and businesses you send to. For now compose accepts pasted/typed addresses — this view will turn into the source of truth."
      bullets={[
        "CSV import + dedupe",
        "Segments (tags + filters)",
        "Suppression list (bounces, unsubscribes)",
        "Per-contact send history",
      ]}
    />
  );
}
