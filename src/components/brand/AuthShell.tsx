import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthShell({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setError(null);
    setNotice(null);
    if (isRegister && password.length < 8)
      return setError("Use at least 8 characters for your password.");
    setBusy(true);
    try {
      if (isRegister) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: String(f.get("name") ?? "").trim() },
            emailRedirectTo: `${window.location.origin}/app`,
          },
        });
        if (signUpError) {
          const duplicate = /already|registered|exists/i.test(signUpError.message);
          setError(
            duplicate
              ? "An account with this email may already exist. Try logging in or resetting your password."
              : "We couldn't create your account. Check your details and try again.",
          );
          return;
        }
        if (data.session) {
          navigate({ to: "/app", replace: true });
          return;
        }
        setNotice(
          "Your account has been created. Check your email for the confirmation link, then log in.",
        );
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
    <div className="grid min-h-screen lg:grid-cols-2">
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
              <p className="mt-1 text-xs leading-5 text-cloud/55">
                Your business, offers and customers.
              </p>
            </div>
            <div className="rounded-2xl border border-cloud/10 bg-cloud/[0.04] p-4">
              <p className="text-2xl font-semibold text-mint">02</p>
              <p className="mt-2 text-sm font-medium">Grow</p>
              <p className="mt-1 text-xs leading-5 text-cloud/55">
                A clear plan, measurable actions.
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="relative flex items-center justify-center overflow-hidden bg-background px-5 py-12 sm:px-10">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-accent/50 blur-3xl" />
        <div className="relative w-full max-w-md space-y-8">
          <Link to="/" className="lg:hidden">
            <Logo />
          </Link>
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
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    onClick={(ev) =>
                      onForgot(
                        String(new FormData(ev.currentTarget.form!).get("email") ?? "").trim(),
                      )
                    }
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <Input
                id="password"
                type="password"
                name="password"
                required
                autoComplete={isRegister ? "new-password" : "current-password"}
              />
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">
                {notice}
              </p>
            )}
            <Button
              type="submit"
              className="h-12 w-full rounded-xl text-sm font-semibold"
              disabled={busy}
            >
              {busy && <Loader2 className="animate-spin" />}
              {isRegister ? "Create account" : "Log in"}
            </Button>
          </form>
          <p className="text-center text-sm text-muted-foreground">
            {isRegister ? "Already have an account? " : "New to Kaliza? "}
            <Link
              to={isRegister ? "/login" : "/register"}
              className="font-semibold text-foreground underline-offset-4 hover:underline"
            >
              {isRegister ? "Log in" : "Create one"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
