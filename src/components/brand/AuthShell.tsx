import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/lib/supabase";
import { registerAccount } from "@/lib/auth.functions";
import { DATA_POLICY_VERSION, TERMS_VERSION } from "@/lib/data-policy";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthShell({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const register = useServerFn(registerAccount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const acceptedTerms = f.get("acceptTerms") === "on";
    setError(null);
    setNotice(null);
    if (isRegister && password.length < 8)
      return setError("Use at least 8 characters for your password.");
    if (isRegister && !acceptedTerms)
      return setError("You must review and accept the Terms and Agreements to create an account.");
    setBusy(true);
    try {
      if (isRegister) {
        const result = await register({
          data: {
            fullName: String(f.get("name") ?? "").trim(),
            email,
            password,
            acceptedTerms: true,
            termsVersion: TERMS_VERSION,
            dataPolicyVersion: DATA_POLICY_VERSION,
          },
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
        if (loginError) {
          setNotice("Your account has been created. Please log in.");
          return;
        }
        navigate({ to: "/app", replace: true });
        return;
      }
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) return setError("Email or password is incorrect.");
      navigate({ to: "/app", replace: true });
    } catch {
      setError("Something went wrong. Please check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onForgot(email: string) {
    setError(null);
    if (!email) return setError("Enter your email above first.");
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (err) setError("We couldn't send the reset email. Please try again.");
    else setNotice("If an account exists for that email, a reset link is on its way.");
  }
  return (
    <div className="auth-shell grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-midnight p-12 text-cloud lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 glow-mint" />
        <Link to="/" className="relative">
          <Logo tone="dark" />
        </Link>
        <div className="relative space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-mint">
            A smarter way to grow
          </p>
          <h2 className="text-5xl font-semibold leading-[1.04] tracking-tight xl:text-6xl">
            Make growth your <span className="text-mint">daily advantage.</span>
          </h2>
          <p className="max-w-md text-base leading-7 text-cloud/65">
            One intelligent workspace to understand your business, find opportunities and manage
            your Facebook and Instagram advertising.
          </p>
          <div className="grid max-w-md grid-cols-2 gap-3 pt-4">
            <div className="rounded-2xl border border-cloud/10 bg-cloud/[0.04] p-4">
              <p className="text-2xl font-semibold text-mint">01</p>
              <p className="mt-2 text-sm font-medium">Understand</p>
              <p className="mt-1 text-xs leading-5 text-cloud/55">Your business, offers and customers.</p>
            </div>
            <div className="rounded-2xl border border-cloud/10 bg-cloud/[0.04] p-4">
              <p className="text-2xl font-semibold text-mint">02</p>
              <p className="mt-2 text-sm font-medium">Grow</p>
              <p className="mt-1 text-xs leading-5 text-cloud/55">A clear plan, measurable actions.</p>
            </div>
          </div>
        </div>
      </div>
      <div className="relative flex items-center justify-center overflow-hidden bg-background px-5 py-12 sm:px-10">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-accent/50 blur-3xl" />
        <div className="relative w-full max-w-md space-y-8">
          <Link to="/" className="lg:hidden"><Logo /></Link>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-foreground">
              {isRegister ? "Get started" : "Your workspace"}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {isRegister ? "Start growing with Kaliza." : "Good to have you back."}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {isRegister ? "Set up takes a few minutes." : "Log in to manage your growth."}
            </p>
          </div>
          <form className="space-y-5" onSubmit={onSubmit}>
            {isRegister && (
              <div className="space-y-2">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" name="name" autoComplete="name" required />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {!isRegister && (
                  <button type="button" className="text-xs text-muted-foreground hover:text-foreground"
                    onClick={(ev) => onForgot(String(new FormData(ev.currentTarget.form!).get("email") ?? "").trim())}>
                    Forgot password?
                  </button>
                )}
              </div>
              <Input id="password" type="password" name="password" required
                autoComplete={isRegister ? "new-password" : "current-password"} />
            </div>
            {isRegister && (
              <section aria-labelledby="data-policy-heading" className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
                <div>
                  <h2 id="data-policy-heading" className="text-sm font-semibold">How Kaliza's shared intelligence works</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Every account contributes eligible business workspace data to improve Kaliza's shared intelligence network. This applies to both Free and Paid plans; it is part of using Kaliza, not an optional contribution.
                  </p>
                </div>
                <div className="space-y-1 text-sm leading-6 text-muted-foreground">
                  <p><strong className="text-foreground">Free:</strong> use the free-plan features. Premium network insights and cross-business opportunities are not included.</p>
                  <p><strong className="text-foreground">Paid:</strong> contributes under the same data rules and unlocks premium shared insights according to the plan.</p>
                  <p>Eligible data is used in aggregated or de-identified form for network insights. Credentials, payment-card details and directly identifying customer records are not shared as cross-business insights.</p>
                </div>
                <label htmlFor="acceptTerms" className="flex cursor-pointer items-start gap-3 border-t border-border pt-3 text-sm leading-6">
                  <input id="acceptTerms" name="acceptTerms" type="checkbox" required
                    className="mt-1 h-4 w-4 shrink-0 rounded border-input accent-primary" />
                  <span>
                    I have read and agree to the <Link to="/terms" className="font-semibold text-foreground underline underline-offset-4">Terms and Agreements</Link>, including the data-use policy described there.
                  </span>
                </label>
              </section>
            )}
            {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            {notice && <p className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">{notice}</p>}
            <Button type="submit" className="h-12 w-full rounded-xl text-sm font-semibold" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {isRegister ? "Create account" : "Log in"}
            </Button>
          </form>
          <p className="text-center text-sm text-muted-foreground">
            {isRegister ? "Already have an account? " : "New to Kaliza? "}
            <Link to={isRegister ? "/login" : "/register"} className="font-semibold text-foreground underline-offset-4 hover:underline">
              {isRegister ? "Log in" : "Create one"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
