import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password — Kaliza" },
      { name: "description", content: "Choose a new password for your Kaliza account." },
      { property: "og:title", content: "Reset password — Kaliza" },
      { property: "og:description", content: "Choose a new password for your Kaliza account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters for your new password.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match. Check both fields and try again.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError("This reset link may be invalid or expired. Request a new link and try again.");
        return;
      }
      setSaved(true);
    } catch {
      setError("We couldn't update your password. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell relative grid min-h-screen overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(26rem,0.9fr)]">
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-midnight p-10 text-cloud lg:flex xl:p-14">
        <div className="pointer-events-none absolute inset-0 glow-mint" />
        <Link to="/" className="relative z-10 w-fit"><Logo tone="dark" /></Link>
        <div className="relative z-10 max-w-xl space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-mint">Account security</p>
          <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight xl:text-6xl">
            A fresh start, <span className="text-mint">securely.</span>
          </h1>
          <p className="max-w-md text-base leading-7 text-cloud/70">
            Choose a strong password to protect your Kaliza workspace and keep your growth plans in your hands.
          </p>
          <div className="inline-flex items-center gap-3 rounded-2xl border border-cloud/10 bg-cloud/[0.06] px-4 py-3 text-sm text-cloud/80">
            <ShieldCheck className="h-5 w-5 text-mint" />
            Your password is updated securely through your account session.
          </div>
        </div>
        <p className="relative z-10 text-xs text-cloud/45">Your growth partner, working with you.</p>
      </section>

      <section className="relative flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-accent/70 blur-3xl" />
        <div className="relative w-full max-w-md">
          <Link to="/login" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to log in
          </Link>
          <div className="rounded-[1.75rem] border border-border/80 bg-card/95 p-6 shadow-[0_24px_70px_-38px_oklch(0.35_0.16_292_/_45%)] sm:p-9">
            {saved ? (
              <div className="space-y-6 text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-foreground">All set</p>
                  <h2 className="text-2xl font-semibold tracking-tight">Password updated</h2>
                  <p className="text-sm leading-6 text-muted-foreground">Your new password is ready. Sign in to continue to your Kaliza workspace.</p>
                </div>
                <Button className="h-12 w-full rounded-xl" onClick={() => navigate({ to: "/login", replace: true })}>
                  Continue to log in
                </Button>
              </div>
            ) : (
              <>
                <div className="mb-8 space-y-4">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
                    <LockKeyhole className="h-6 w-6" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-foreground">Secure your account</p>
                    <h2 className="text-3xl font-semibold tracking-tight">Create a new password</h2>
                    <p className="text-sm leading-6 text-muted-foreground">Choose a password you haven't used before. It must be at least 8 characters.</p>
                  </div>
                </div>
                <form onSubmit={onSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="password">New password</Label>
                    <div className="relative">
                      <Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} className="h-12 rounded-xl pr-12" />
                      <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-3 grid place-items-center text-muted-foreground hover:text-foreground">
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm new password</Label>
                    <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={8} className="h-12 rounded-xl" />
                  </div>
                  {error && <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{error}</p>}
                  <Button type="submit" className="h-12 w-full rounded-xl text-sm font-semibold" disabled={busy}>
                    {busy ? "Updating password…" : "Save new password"}
                  </Button>
                </form>
                <p className="mt-6 text-center text-xs leading-5 text-muted-foreground">Having trouble with your link? <Link to="/login" className="font-semibold text-foreground underline underline-offset-4">Request another reset email</Link>.</p>
              </>
            )}
          </div>
          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4" /> Your account security matters to Kaliza
          </div>
        </div>
      </section>
    </main>
  );
}
