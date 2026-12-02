import { createFileRoute } from "@tanstack/react-router";
import { AuthShell } from "@/components/brand/AuthShell";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — Kaliza" },
      { name: "description", content: "Log in to your Kaliza account." },
      { property: "og:title", content: "Log in — Kaliza" },
      { property: "og:description", content: "Log in to your Kaliza account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <AuthShell mode="login" />,
});
