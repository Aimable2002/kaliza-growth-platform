import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { registerAccount } from "@/lib/auth.functions";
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
    setError(null);
    setNotice(null);
    if (isRegister && password.length < 8) return setError("Use at least 8 characters for your password.");
    setBusy(true);
    try {
      if (isRegister) {
        const r = await register({ data: { fullName: String(f.get("name") ?? ""), email, password } });
        if (!r.ok) return setError(r.error);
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
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    if (err) setError("We couldn't send the reset email. Please try again.");
    else setNotice("If an account exists for that email, a reset link is on its way.");
  }
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-midnight p-12 text-cloud lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 glow-mint" />
        <Link to="/" className="relative"><Logo tone="dark" /></Link>
        <div className="relative space-y-4">
          <h2 className="text-4xl font-bold leading-tight">Your business growth, <span className="text-mint">intelligently</span> managed.</h2>
          <p className="max-w-md text-cloud/65">Your agent learns your business from the first conversation.</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-7">
          <Link to="/" className="lg:hidden"><Logo /></Link>
          <div>
            <h1 className="text-2xl font-bold">{isRegister ? "Create your account" : "Welcome back"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{isRegister ? "Set up takes a few minutes." : "Log in to manage your growth."}</p>
          </div>
          <form className="space-y-4" onSubmit={onSubmit}>
            {isRegister && <div className="space-y-2"><Label htmlFor="name">Full name</Label><Input id="name" name="name" autoComplete="name" required /></div>}
            <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required /></div>
            <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="password">Password</Label>{!isRegister && <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={(ev) => onForgot(String(new FormData(ev.currentTarget.form!).get("email") ?? "").trim())}>Forgot password?</button>}</div><Input id="password" type="password" name="password" required autoComplete={isRegister ? "new-password" : "current-password"} /></div>
            {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            {notice && <p className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">{notice}</p>}
            <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{isRegister ? "Create account" : "Log in"}</Button>
          </form>
          <p className="text-center text-sm text-muted-foreground">
            {isRegister ? "Already have an account? " : "New to Kaliza? "}
            <Link to={isRegister ? "/login" : "/register"} className="font-semibold text-foreground underline-offset-4 hover:underline">{isRegister ? "Log in" : "Create one"}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
