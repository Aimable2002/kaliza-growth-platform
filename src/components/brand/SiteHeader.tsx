import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/" aria-label="Kaliza home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
          <a href="#how" className="hover:text-foreground">
            How it works
          </a>
          <a href="#capabilities" className="hover:text-foreground">
            Capabilities
          </a>
          <a href="#pricing" className="hover:text-foreground">
            Pricing
          </a>
          <a href="#faq" className="hover:text-foreground">
            FAQ
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/login">Log in</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/register">Get started</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-midnight text-cloud/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo tone="dark" />
          <p className="max-w-xs text-sm">
            Your AI business-growth manager. Advertising on Facebook and Instagram.
          </p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-cloud">Product</p>
          <a href="/#how" className="block hover:text-cloud">
            How it works
          </a>
          <a href="/#pricing" className="block hover:text-cloud">
            Pricing
          </a>
          <Link to="/brand" className="block hover:text-cloud">
            Brand
          </Link>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-cloud">Account</p>
          <Link to="/register" className="block hover:text-cloud">
            Create account
          </Link>
          <Link to="/login" className="block hover:text-cloud">
            Log in
          </Link>
        </div>
      </div>
      <div className="border-t border-cloud/10 py-5 text-center text-xs">
        © Kaliza. Advertising results vary and are never guaranteed.
      </div>
    </footer>
  );
}
