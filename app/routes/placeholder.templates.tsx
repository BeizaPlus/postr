import { Placeholder } from "../components/Placeholder";
export default function P() {
  return (
    <Placeholder
      title="Templates"
      blurb="Reusable subject + body blocks per project, with variable tokens like {{first_name}} and {{company}}."
      bullets={[
        "Per-project library",
        "Variable preview against a sample contact",
        "Version history",
        "Insert-on-compose dropdown (already wired)",
      ]}
    />
  );
}
