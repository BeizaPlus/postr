import { Placeholder } from "../components/Placeholder";
export default function P() {
  return (
    <Placeholder
      title="Projects"
      blurb="Each project owns its domain, sender identities, signature, and weekly posting schedule. Switch projects from the topbar."
      bullets={[
        "Add / verify domains (SPF, DKIM, DMARC)",
        "Multiple senders per project",
        "Weekly posting slot editor",
        "Pause queue per project",
      ]}
    />
  );
}
