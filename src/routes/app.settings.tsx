import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, LoaderCircle, UserRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app/kit";
import { supabase } from "@/lib/supabase";

type Preferences = { lowBalance: boolean; campaignUpdates: boolean; paymentUpdates: boolean; inAppEnabled: boolean; smsEnabled: boolean };

const defaults: Preferences = { lowBalance: true, campaignUpdates: true, paymentUpdates: true, inAppEnabled: true, smsEnabled: true };

export const Route = createFileRoute("/app/settings")({
  head: () => ({ meta: [{ title: "Settings — Kaliza" }, { name: "description", content: "Manage your account and notification preferences." }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const [{ data }, stored] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("notification_preferences").select("low_balance,campaign_updates,payment_updates,in_app_enabled,sms_enabled").maybeSingle(),
      ]);
      if (!mounted) return;
      setName(String(data.user?.user_metadata?.["full_name"] ?? ""));
      setPhone(String(data.user?.phone ?? ""));
      if (stored.data) setPreferences({
        lowBalance:stored.data.low_balance,campaignUpdates:stored.data.campaign_updates,paymentUpdates:stored.data.payment_updates,
        inAppEnabled:stored.data.in_app_enabled,smsEnabled:stored.data.sms_enabled,
      });
      setLoading(false);
    })();
    return () => { mounted = false; };
  }, []);

  async function save() {
    setSaving(true); setNotice(null); setError(null);
    const { error: authError } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
    if (authError) {
      setError("Account details could not be saved. Please try again.");
      setSaving(false);
      return;
    }
    const {data:userData}=await supabase.auth.getUser();
    const {error:preferencesError}=await supabase.from("notification_preferences").upsert({
      user_id:userData.user?.id,low_balance:preferences.lowBalance,campaign_updates:preferences.campaignUpdates,
      payment_updates:preferences.paymentUpdates,in_app_enabled:preferences.inAppEnabled,sms_enabled:preferences.smsEnabled,
      updated_at:new Date().toISOString(),
    });
    if(preferencesError){
      setError("Account details were saved, but notification preferences could not be saved.");
      setSaving(false);
      return;
    }
    setNotice("Your account details and notification preferences have been saved.");
    setSaving(false);
  }

  function updatePreference(key: keyof Preferences, checked: boolean) {
    setPreferences((current) => ({ ...current, [key]: checked }));
    setNotice(null);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader title="Settings" description="Your account and the updates you want to receive." />
      <section className="border-y border-border/70 py-6">
        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-muted"><UserRound className="h-5 w-5" /></span><div><h2 className="font-semibold">Account details</h2><p className="text-xs text-muted-foreground">Used for your Kaliza account and service updates.</p></div></div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="name">Full name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} disabled={loading} /></div>
          <div className="space-y-2"><Label htmlFor="phone">Phone for SMS alerts</Label><Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={loading} placeholder="+250…" /></div>
        </div>
      </section>
      <section className="space-y-5">
        <div><h2 className="font-semibold">Notifications</h2><p className="mt-1 text-xs text-muted-foreground">Choose which in-app and message updates you want. Delivery channels depend on the Bird connection.</p></div>
        {([
          ["lowBalance", "Low advertising balance", "When funds approach the configured minimum."],
          ["campaignUpdates", "Campaign updates", "When campaigns launch, pause or need attention."],
          ["paymentUpdates", "Payments and withdrawals", "When deposits or withdrawal requests change status."],
          ["inAppEnabled", "In-app notifications", "Show updates in your Kaliza notification inbox."],
          ["smsEnabled", "SMS notifications", "Send eligible updates to your verified phone number through Bird."],
        ] as const).map(([key, title, description]) => (
          <div key={key} className="flex items-center justify-between gap-4 border-b border-border/60 pb-4">
            <div><p className="text-sm font-medium">{title}</p><p className="mt-1 text-xs text-muted-foreground">{description}</p></div>
            <Switch checked={preferences[key]} onCheckedChange={(checked) => updatePreference(key, checked)} aria-label={title} disabled={loading} />
          </div>
        ))}
      </section>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="flex items-center gap-2 text-sm text-success"><Check className="h-4 w-4" /> {notice}</p>}
      <div className="flex justify-end"><Button onClick={save} disabled={loading || saving}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save changes</Button></div>
    </div>
  );
}
