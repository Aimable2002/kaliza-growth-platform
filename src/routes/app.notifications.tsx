import { createFileRoute } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { EmptyState, PageHeader, Panel } from "@/components/app/kit";

export const Route = createFileRoute("/app/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Kaliza" },
      { name: "description", content: "Payment, campaign, balance and withdrawal updates." },
      { property: "og:title", content: "Notifications — Kaliza" },
      { property: "og:description", content: "Payment, campaign, balance and withdrawal updates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <>
      <PageHeader title="Notifications" />
      <Panel><EmptyState icon={Bell} title="You're all caught up" description="Payment, campaign, balance and withdrawal updates will appear here." /></Panel>
    </>
  ),
});
