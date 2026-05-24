import { Placeholder } from "../components/Placeholder";
export default function P() {
  return (
    <Placeholder
      title="Queue"
      blurb="Buffer-style queue. Compose once, drop into the queue, Postr drains it into your project's weekly posting slots."
      bullets={[
        "Drag-to-reorder queued items",
        "Pause / resume per project",
        "Skip slot, swap slots",
        "Shows next slot fill in real time",
      ]}
    />
  );
}
