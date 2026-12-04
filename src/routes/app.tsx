import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouteContext,
} from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { setActiveBusiness, useActiveBusiness } from "@/lib/business";
import { Plus } from "lucide-react";
import {
  Bell,
  Bot,
  Building2,
  ChevronsUpDown,
  Home,
  Megaphone,
  Settings,
  ShieldCheck,
  Wallet,
  CreditCard,
  Image,
  BrainCircuit,
  Lightbulb,
  Compass,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/app")({
  // Session lives in browser storage, so this gate runs client-side only.
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
    return { user: { email: data.user.email ?? "" } };
  },
  component: AppLayout,
});

const nav = [
  { to: "/app", label: "Home", icon: Home, exact: true },
  { to: "/app/agent", label: "Agent", icon: Bot, exact: false },
  { to: "/app/campaigns", label: "Campaigns", icon: Megaphone, exact: false },
  { to: "/app/business", label: "Business", icon: Building2, exact: false },
  { to: "/app/intelligence", label: "Insights", icon: BrainCircuit, exact: false },
] as const;

function BusinessSwitcher() {
  const { businesses, active } = useActiveBusiness();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-sidebar-border bg-sidebar-accent/60 p-2.5 text-left hover:bg-sidebar-accent">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-mint/15 font-display text-sm font-bold text-mint">
            {active ? active.name.charAt(0).toUpperCase() : "+"}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-cloud">
              {active?.name ?? "No business yet"}
            </span>
            <span className="block truncate text-xs text-sidebar-foreground/70">
              Switch business
            </span>
          </span>
          <ChevronsUpDown className="h-4 w-4 text-sidebar-foreground/60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <DropdownMenuLabel>Your businesses</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {businesses.map((b) => (
          <DropdownMenuItem
            key={b.id}
            onSelect={() => setActiveBusiness(b.id)}
            className={b.id === active?.id ? "font-semibold" : ""}
          >
            {b.name}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem asChild>
          <Link to="/app/onboarding">
            <Plus /> Add a business
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MarketingStatus() {
  const { active } = useActiveBusiness();
  const label = active ? active.marketing_status.replace("_", " ") : "No business yet";
  return (
    <span className="hidden text-sm text-muted-foreground lg:block">
      Marketing status: <span className="font-medium capitalize text-foreground">{label}</span>
    </span>
  );
}

function AdminNav() {
  const access = useQuery({
    queryKey: ["admin-nav-access"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return false;
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", auth.user.id);
      if (error) return false;
      return (data ?? []).some((item) => item.role === "admin");
    },
  });
  if (!access.data) return null;
  return (
    <Link
      to="/app/admin"
      className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent hover:text-cloud"
    >
      <ShieldCheck className="h-4 w-4" /> Admin control centre
    </Link>
  );
}

function SignOutButton() {
  const navigate = useNavigate();
  const { queryClient } = useRouteContext({ from: "/app" });
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Log out"
      onClick={async () => {
        await queryClient.cancelQueries();
        queryClient.clear();
        await supabase.auth.signOut();
        navigate({ to: "/login", replace: true });
      }}
    >
      <LogOut />
    </Button>
  );
}

function SidebarSignOutButton() {
  const navigate = useNavigate();
  const { queryClient } = useRouteContext({ from: "/app" });
  return (
    <button
      type="button"
      onClick={async () => {
        await queryClient.cancelQueries();
        queryClient.clear();
        await supabase.auth.signOut();
        navigate({ to: "/login", replace: true });
      }}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-sidebar-foreground/80 transition hover:bg-red-500/10 hover:text-red-300"
    >
      <LogOut className="h-4 w-4" /> Log out
    </button>
  );
}

function AppLayout() {
  return (
    <div className="kaliza-shell min-h-screen bg-background lg:grid lg:grid-cols-[276px_minmax(0,1fr)]">
      <aside className="kaliza-sidebar sticky top-0 hidden h-screen flex-col px-5 py-6 text-sidebar-foreground lg:flex">
        <Link to="/" className="mb-9 px-2">
          <Logo tone="dark" />
        </Link>
        <nav className="space-y-1">
          <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/45">
            Grow your business
          </p>
          {nav.map(({ to, label, icon: Icon, exact }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact }}
              className="kaliza-nav-link group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium text-sidebar-foreground/75 transition-all hover:bg-sidebar-accent hover:text-cloud data-[status=active]:bg-violet-600 data-[status=active]:font-semibold data-[status=active]:text-white [&[data-status=active]_svg]:text-white"
            >
              <Icon className="h-[17px] w-[17px] opacity-80" /> {label}
            </Link>
          ))}
          <p className="mb-3 mt-6 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/45">Intelligence</p>
          {[
            { to: "/app/opportunities", label: "Opportunities", icon: Lightbulb },
            { to: "/app/strategy", label: "Strategy center", icon: Compass },
          ].map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="kaliza-nav-link group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium text-sidebar-foreground/75 transition-all hover:bg-sidebar-accent hover:text-cloud data-[status=active]:bg-mint data-[status=active]:font-semibold data-[status=active]:text-midnight [&[data-status=active]_svg]:text-midnight">
              <Icon className="h-[17px] w-[17px] opacity-80" /> {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-sidebar-border pt-5">
          <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/45">
            Account
          </p>
          {[
            { to: "/app/wallet", label: "Advertising wallet", icon: Wallet },
            { to: "/app/billing", label: "Billing and AI credits", icon: CreditCard },
            { to: "/app/creatives", label: "Creative library", icon: Image },
            { to: "/app/notifications", label: "Notifications", icon: Bell },
            { to: "/app/settings", label: "Settings", icon: Settings },
          ].map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="kaliza-nav-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-cloud data-[status=active]:bg-sidebar-accent data-[status=active]:text-cloud"
            >
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
          <AdminNav />
          <div className="mt-5 border-t border-sidebar-border pt-4">
            <BusinessSwitcher />
            <div className="mt-3">
              <SidebarSignOutButton />
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col pb-20 lg:pb-0">
        <header className="kaliza-topbar sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b border-border/70 bg-background/90 px-5 backdrop-blur-xl md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="lg:hidden">
              <Logo />
            </Link>
            <div className="hidden lg:block">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Business growth workspace
              </p>
              <MarketingStatus />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              asChild
              variant="outline"
              className="hidden h-10 rounded-xl border-border/80 bg-card px-4 text-xs sm:inline-flex"
            >
              <Link to="/app/agent">
                <Bot className="mr-2 h-4 w-4" /> Ask Kaliza
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon" aria-label="Wallet" className="rounded-xl">
              <Link to="/app/wallet">
                <Wallet />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon" aria-label="Billing" className="rounded-xl">
              <Link to="/app/billing">
                <CreditCard />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="Creative library"
              className="rounded-xl"
            >
              <Link to="/app/creatives">
                <Image />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              className="rounded-xl"
            >
              <Link to="/app/notifications">
                <Bell />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="Settings"
              className="rounded-xl"
            >
              <Link to="/app/settings">
                <Settings />
              </Link>
            </Button>
            <SignOutButton />
          </div>
        </header>
        <main className="kaliza-main mx-auto w-full max-w-[1440px] flex-1 px-5 py-7 md:px-8 md:py-9 xl:px-12">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border/80 bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 shadow-[0_-8px_30px_rgba(16,28,44,0.06)] backdrop-blur-xl lg:hidden">
        {nav.map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact }}
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-medium text-muted-foreground transition-colors data-[status=active]:bg-accent/70 data-[status=active]:font-semibold data-[status=active]:text-accent-foreground [&[data-status=active]_svg]:text-accent-foreground"
          >
            <Icon className="h-[19px] w-[19px]" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
