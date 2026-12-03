import type { Metadata } from "next";
import SignalLab from "./signal-lab";

export const metadata: Metadata = {
  title: {
    absolute: "Signal Lab — Sentry observability",
  },
  description:
    "A live Sentry observability and signal-testing dashboard for the Imaha7 portfolio.",
};

export default function Page() {
  return <SignalLab />;
}
