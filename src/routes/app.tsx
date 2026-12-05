import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouteContext,
} from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LogOut, Search, Rocket, ChevronDown, MoreHorizontal, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getMyNotifications, markNotificationRead } from "@/lib/notifications.functions";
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
    const metadata = data.user.user_metadata ?? {};
    const name =
      (typeof metadata["full_name"] === "string" && metadata["full_name"].trim()) ||
      (typeof metadata["name"] === "string" && metadata["name"].trim()) ||
      "";
    return { user: { email: data.user.email ?? "", name } };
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
      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-sidebar-foreground/80 transition hover:bg-destructive/10 hover:text-destructive"
    >
      <LogOut className="h-4 w-4" /> Log out
    </button>
  );
}

function AppLayout() {
  const [searchText, setSearchText] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const navigate = useNavigate();
  const { queryClient, user } = useRouteContext({ from: "/app" });
  const notifications = useQuery({
    queryKey: ["my-notifications"],
    queryFn: async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      return getMyNotifications({ data: { accessToken: session.session.access_token } });
    },
    refetchInterval: 60000,
  });
  const markRead = useMutation({
    mutationFn: async (notificationId: string) => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in again.");
      return markNotificationRead({
        data: { accessToken: session.session.access_token, notificationId },
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["my-notifications"] }),
  });
  const notificationItems = notifications.data ?? [];
  const unreadNotifications = notificationItems.filter(
    (item) => !item.read_at && item.channel === "in_app",
  ).length;
  const searchItems = [
    { label: "Home", description: "Business growth overview", to: "/app" },
    { label: "Agent", description: "Talk to your AI growth manager", to: "/app/agent" },
    { label: "Campaigns", description: "Create and manage Meta campaigns", to: "/app/campaigns" },
    { label: "Business", description: "Business profile and knowledge", to: "/app/business" },
    {
      label: "Opportunities",
      description: "Explore growth opportunities",
      to: "/app/opportunities",
    },
    { label: "Strategy center", description: "Review your growth strategy", to: "/app/strategy" },
    { label: "Advertising wallet", description: "Manage campaign funds", to: "/app/wallet" },
    { label: "Notifications", description: "Recent account activity", to: "/app/notifications" },
    { label: "Settings", description: "Manage your account", to: "/app/settings" },
  ] as const;
  const matchingSearchItems = searchItems.filter((item) =>
    `${item.label} ${item.description}`.toLowerCase().includes(searchText.toLowerCase()),
  );
  return (
    <div className="kaliza-shell min-h-screen bg-background lg:grid lg:grid-cols-[224px_minmax(0,1fr)]">
      <aside className="kaliza-sidebar sticky top-0 hidden h-dvh overflow-y-auto flex-col px-4 py-5 text-sidebar-foreground lg:flex">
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
              className="kaliza-nav-link group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium text-sidebar-foreground/75 transition-all hover:bg-sidebar-accent hover:text-cloud data-[status=active]:bg-primary data-[status=active]:font-semibold data-[status=active]:text-primary-foreground [&[data-status=active]_svg]:text-primary-foreground"
            >
              <Icon className="h-[17px] w-[17px] opacity-80" /> {label}
            </Link>
          ))}
          <p className="mb-3 mt-6 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/45">
            Intelligence
          </p>
          {[
            { to: "/app/opportunities", label: "Opportunities", icon: Lightbulb },
            { to: "/app/strategy", label: "Strategy center", icon: Compass },
          ].map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="kaliza-nav-link group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium text-sidebar-foreground/75 transition-all hover:bg-sidebar-accent hover:text-cloud data-[status=active]:bg-mint data-[status=active]:font-semibold data-[status=active]:text-midnight [&[data-status=active]_svg]:text-midnight"
            >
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
        <header className="kaliza-topbar sticky top-0 z-30 grid grid-cols-[minmax(0,1fr)_auto] min-h-[76px] items-center gap-x-3 gap-y-2 border-b border-border/70 bg-background/90 px-4 backdrop-blur-xl md:px-8">
          <Link to="/app" className="min-w-0 sm:hidden" aria-label="Kaliza Home">
            <Logo className="h-8" />
          </Link>
          <div className="kaliza-search relative col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:row-start-1 lg:max-w-[620px]">
            <div className="flex h-11 items-center gap-3 rounded-full border border-border/70 bg-accent/80 px-4 shadow-sm focus-within:border-border focus-within:ring-2 focus-within:ring-ring/60 dark:border-border/20 dark:bg-card/25">
              <Search className="h-4 w-4 shrink-0 text-primary dark:text-primary" />
              <input
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setSearchOpen(false);
                  if (event.key === "Enter" && matchingSearchItems[0]) {
                    void navigate({ to: matchingSearchItems[0].to });
                    setSearchOpen(false);
                  }
                }}
                placeholder="Search anything in Kaliza..."
                aria-label="Search Kaliza"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              {searchText && (
                <button
                  onClick={() => setSearchText("")}
                  aria-label="Clear search"
                  className="text-xs text-muted-foreground"
                >
                  Clear
                </button>
              )}
            </div>
            {searchOpen && searchText.trim() && (
              <div className="absolute left-0 right-0 top-14 z-50 overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-xl dark:border-border/20">
                <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  Search suggestions
                </p>
                {matchingSearchItems.length ? (
                  matchingSearchItems.slice(0, 6).map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchText("");
                      }}
                      className="block rounded-xl px-3 py-2.5 hover:bg-accent dark:hover:bg-card/40"
                    >
                      <span className="block text-sm font-semibold">{item.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {item.description}
                      </span>
                    </Link>
                  ))
                ) : (
                  <p className="px-3 py-3 text-sm text-muted-foreground">
                    No matching Kaliza pages.
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-1.5">
            <Button
              asChild
              className="hidden h-10 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary sm:inline-flex"
            >
              <Link to="/app/campaigns">
                <Rocket className="mr-2 h-4 w-4" /> New campaign
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Notifications, ${unreadNotifications} unread`}
                  className="relative grid h-10 w-10 place-items-center rounded-xl text-foreground transition hover:bg-accent dark:hover:bg-card/30"
                >
                  <Bell className="h-5 w-5" />
                  {unreadNotifications > 0 && (
                    <span className="absolute right-1 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-primary-foreground">
                      {unreadNotifications > 9 ? "9+" : unreadNotifications}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-2">
                <div className="flex items-center justify-between gap-3 px-2 py-2">
                  <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
                  {unreadNotifications > 0 && (
                    <span className="text-xs font-medium text-primary dark:text-primary">
                      {unreadNotifications} unread
                    </span>
                  )}
                </div>
                <DropdownMenuSeparator />
                {notifications.isLoading ? (
                  <p className="px-3 py-4 text-sm text-muted-foreground">Loading notifications…</p>
                ) : notifications.isError ? (
                  <p role="alert" className="px-3 py-4 text-sm text-destructive">
                    Notifications could not be loaded.
                  </p>
                ) : notificationItems.length ? (
                  notificationItems.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl px-3 py-2.5 ${!item.read_at && item.channel === "in_app" ? "bg-accent/80 dark:bg-card/30" : ""}`}
                    >
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                        {item.body}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(item.created_at).toLocaleString()}
                        </span>
                        {!item.read_at && item.channel === "in_app" && (
                          <button
                            type="button"
                            onClick={() => markRead.mutate(item.id)}
                            disabled={markRead.isPending}
                            className="text-[11px] font-semibold text-primary hover:underline disabled:opacity-50 dark:text-primary"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="px-3 py-4 text-sm text-muted-foreground">You’re all caught up.</p>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/app/notifications">View all notifications</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label="Open profile menu"
                  className="flex h-10 items-center gap-2 rounded-full border border-border/70 bg-accent/70 px-2.5 text-sm font-semibold text-primary hover:bg-accent dark:border-border/20 dark:bg-card/30 dark:text-primary"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-xs font-bold dark:bg-primary">
                    {(user.email || "U").slice(0, 1).toUpperCase()}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>{user.email || "Your account"}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/app/settings">
                    <UserRound className="mr-2 h-4 w-4" /> My account
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/app/billing">
                    <CreditCard className="mr-2 h-4 w-4" /> Billing and AI credits
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/app/settings">
                    <Settings className="mr-2 h-4 w-4" /> Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={async () => {
                    await queryClient.cancelQueries();
                    queryClient.clear();
                    await supabase.auth.signOut();
                    await navigate({ to: "/login", replace: true });
                  }}
                  className="text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="kaliza-main mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-3 py-4 sm:px-5 sm:py-5 xl:px-7">
          <Outlet />
        </main>
      </div>

      <nav className="kaliza-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border/80 bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 shadow-card backdrop-blur-xl lg:hidden">
        {nav
          .filter(({ to }) =>
            ["/app", "/app/agent", "/app/campaigns", "/app/business"].includes(to),
          )
          .map(({ to, label, icon: Icon, exact }) => (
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-medium text-muted-foreground">
              <MoreHorizontal className="h-[19px] w-[19px]" />
              More
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="mb-2 w-56">
            <DropdownMenuItem asChild>
              <Link to="/app/intelligence">Insights</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/app/opportunities">Opportunities</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/app/strategy">Strategy center</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/app/wallet">Advertising wallet</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/app/billing">Billing and AI credits</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/app/creatives">Creative library</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/app/notifications">Notifications</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/app/settings">Settings</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    </div>
  );
}
