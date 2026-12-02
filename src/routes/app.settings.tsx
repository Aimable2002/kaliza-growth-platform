import { createFileRoute } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/kit";

export const Route = createFileRoute("/app/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Kaliza" },
      { name: "description", content: "Account, notifications and team settings." },
      { property: "og:title", content: "Settings — Kaliza" },
      { property: "og:description", content: "Account, notifications and team settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Account">
          <div className="space-y-4">
            <div className="space-y-2"><Label htmlFor="name">Full name</Label><Input id="name" /></div>
            <div className="space-y-2"><Label htmlFor="phone">Phone for SMS alerts</Label><Input id="phone" type="tel" /></div>
            <Button disabled>Save changes</Button>
          </div>
        </Panel>
        <Panel title="Notifications">
          {["Low advertising balance", "Campaign launched or paused", "Payments and withdrawals"].map((n) => (
            <div key={n} className="flex items-center justify-between py-2.5 text-sm"><span>{n}</span><Switch defaultChecked aria-label={n} /></div>
          ))}
        </Panel>
      </div>
    </>
  ),
});
