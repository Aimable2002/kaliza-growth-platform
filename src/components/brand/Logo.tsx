import { cn } from "@/lib/utils";

type Tone = "light" | "dark" | "mono";

/** Kaliza K symbol: a solid stem and lower leg, with the upper arm rising as a growth arrow. */
export function KSymbol({ className, tone = "light" }: { className?: string; tone?: Tone }) {
  const body =
    tone === "dark" ? "var(--cloud)" : tone === "mono" ? "currentColor" : "var(--midnight)";
  const arrow = tone === "mono" ? "currentColor" : "var(--mint)";
  return (
    <svg viewBox="0 0 48 48" className={cn("h-8 w-8", className)} aria-hidden="true">
      <rect x="9" y="8" width="7.5" height="32" rx="1.6" fill={body} />
      <path d="M19.5 25.2 L27.6 25.2 L39 40 L30.2 40 Z" fill={body} />
      <path d="M18.6 26.4 L31.4 13.6" stroke={arrow} strokeWidth="6.6" strokeLinecap="square" />
      <path d="M25.2 8 L40 8 L40 22.8 Z" fill={arrow} />
    </svg>
  );
}

export function Wordmark({ className, tone = "light" }: { className?: string; tone?: Tone }) {
  return (
    <span
      className={cn(
        "font-display text-xl font-extrabold tracking-[-0.035em]",
        tone === "dark" ? "text-cloud" : tone === "mono" ? "text-current" : "text-midnight",
        className,
      )}
    >
      kaliza
    </span>
  );
}

export function Logo({ className, tone = "light" }: { className?: string; tone?: Tone }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)} aria-label="Kaliza">
      <KSymbol tone={tone} className="h-7 w-7" />
      <Wordmark tone={tone} />
    </span>
  );
}

export function AppIcon({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-grid h-14 w-14 place-items-center rounded-2xl bg-midnight shadow-lift",
        className,
      )}
    >
      <KSymbol tone="dark" className="h-[62%] w-[62%]" />
    </span>
  );
}
