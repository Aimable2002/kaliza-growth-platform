import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouteContext } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { setActiveBusiness, useActiveBusiness } from "@/lib/business";
import { Plus } from "lucide-react";
import { Bell, Bot, Building2, ChevronsUpDown, Home, Megaphone, Settings, ShieldCheck, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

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
] as const;

function BusinessSwitcher() {
  const { businesses, active } = useActiveBusiness();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-sidebar-border bg-sidebar-accent/60 p-2.5 text-left hover:bg-sidebar-accent">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-mint/15 font-display text-sm font-bold text-mint">{active ? active.name.charAt(0).toUpperCase() : "+"}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-cloud">{active?.name ?? "No business yet"}</span>
            <span className="block truncate text-xs text-sidebar-foreground/70">Switch business</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 text-sidebar-foreground/60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <DropdownMenuLabel>Your businesses</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {businesses.map((b) => (
          <DropdownMenuItem key={b.id} onSelect={() => setActiveBusiness(b.id)} className={b.id === active?.id ? "font-semibold" : ""}>{b.name}</DropdownMenuItem>
        ))}
        <DropdownMenuItem asChild><Link to="/app/onboarding"><Plus /> Add a business</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MarketingStatus() {
  const { active } = useActiveBusiness();
  const label = active ? active.marketing_status.replace("_", " ") : "No business yet";
  return <span className="hidden text-sm text-muted-foreground lg:block">Marketing status: <span className="font-medium capitalize text-foreground">{label}</span></span>;
}

function AdminNav() {
  const access = useQuery({
    queryKey: ["admin-nav-access"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return false;
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", auth.user.id);
      if (error) return false;
      return (data ?? []).some((item) => item.role === "admin");
    },
  });
  if (!access.data) return null;
  return <Link to="/app/admin" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent hover:text-cloud"><ShieldCheck className="h-4 w-4" /> Admin control centre</Link>;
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

function AppLayout() {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-6 bg-sidebar p-5 text-sidebar-foreground lg:flex">
        <Link to="/"><Logo tone="dark" /></Link>
        <BusinessSwitcher />
        <nav className="space-y-1">
          {nav.map(({ to, label, icon: Icon, exact }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact }}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-sidebar-accent hover:text-cloud data-[status=active]:bg-sidebar-accent data-[status=active]:text-cloud [&[data-status=active]_svg]:text-mint"
            >
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-sidebar-border pt-4">
          {[
            { to: "/app/wallet", label: "Wallet", icon: Wallet },
            { to: "/app/notifications", label: "Notifications", icon: Bell },
            { to: "/app/settings", label: "Settings", icon: Settings },
          ].map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent hover:text-cloud data-[status=active]:bg-sidebar-accent data-[status=active]:text-cloud">
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
          <AdminNav />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/85 px-5 backdrop-blur-md">
          <Link to="/" className="lg:hidden"><Logo /></Link>
          <MarketingStatus />
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="icon" aria-label="Wallet"><Link to="/app/wallet"><Wallet /></Link></Button>
            <Button asChild variant="ghost" size="icon" aria-label="Notifications"><Link to="/app/notifications"><Bell /></Link></Button>
            <Button asChild variant="ghost" size="icon" aria-label="Settings"><Link to="/app/settings"><Settings /></Link></Button>
            <SignOutButton />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-5 md:p-8">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-card/95 backdrop-blur-md lg:hidden">
        {nav.map(({ to, label, icon: Icon, exact }) => (
          <Link key={to} to={to} activeOptions={{ exact }} className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground data-[status=active]:text-foreground [&[data-status=active]_svg]:text-accent-foreground">
            <Icon className="h-5 w-5" />{label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
