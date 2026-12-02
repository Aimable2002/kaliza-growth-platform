import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthShell({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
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
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            {isRegister && <div className="space-y-2"><Label htmlFor="name">Full name</Label><Input id="name" autoComplete="name" /></div>}
            <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" /></div>
            <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} /></div>
            <Button type="submit" className="w-full" disabled>{isRegister ? "Create account" : "Log in"}</Button>
            <p className="rounded-lg bg-accent px-3 py-2 text-xs text-accent-foreground">Accounts open once the Kaliza backend is connected.</p>
          </form>
          <p className="text-center text-sm text-muted-foreground">
            {isRegister ? "Already have an account? " : "New to Kaliza? "}
            <Link to={isRegister ? "/login" : "/register"} className="font-semibold text-foreground underline-offset-4 hover:underline">{isRegister ? "Log in" : "Create one"}</Link>
          </p>
          <p className="text-center text-xs"><Link to="/app" className="text-muted-foreground hover:text-foreground">Preview the app →</Link></p>
        </div>
      </div>
    </div>
  );
}
