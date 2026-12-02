import { createFileRoute } from "@tanstack/react-router";
import { AuthShell } from "@/components/brand/AuthShell";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create your account — Kaliza" },
      { name: "description", content: "Create your Kaliza account and set up your business." },
      { property: "og:title", content: "Create your account — Kaliza" },
      {
        property: "og:description",
        content: "Create your Kaliza account and set up your business.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <AuthShell mode="register" />,
});
