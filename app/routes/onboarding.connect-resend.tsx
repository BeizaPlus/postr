import { useEffect } from "react";
import { useNavigate } from "react-router";
import { Shell } from "./onboarding";

export function meta() {
  return [{ title: "Getting started — Postr" }];
}

export default function ConnectResend() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/app/outbox", { replace: true });
  }, [navigate]);

  return (
    <Shell step={2} of={2} title="Getting started">
      <p className="text-[12.5px] text-neutral-600">
        Setting up your workspace…
      </p>
    </Shell>
  );
}