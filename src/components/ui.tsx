import clsx from "clsx";
import type { ReactNode } from "react";

export const money = (n: number) => `$${n.toFixed(2)}`;

export function Section({ title, icon, action, children, className }: { title: string; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-3xl glass-soft p-4", className)}>
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-white/45">
          {icon}
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "good" | "warn" | "neutral" | "bad"; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
        tone === "good" && "bg-mint/15 text-mint",
        tone === "warn" && "bg-amber/15 text-amber",
        tone === "bad" && "bg-tomato/15 text-tomato",
        tone === "neutral" && "bg-white/8 text-white/60",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Stat({ label, value, sub, big }: { label: string; value: ReactNode; sub?: ReactNode; big?: boolean }) {
  return (
    <div className="rounded-2xl bg-white/[0.06] px-3 py-2.5 ring-1 ring-white/[0.06]">
      <div className="text-[11px] font-medium text-white/45">{label}</div>
      <div className={clsx("tabular font-semibold tracking-tight text-white", big ? "text-[26px] leading-8" : "text-[17px] leading-6")}>{value}</div>
      {sub && <div className="text-[11px] text-white/45">{sub}</div>}
    </div>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, size = "md" }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; size?: "sm" | "md" }) {
  return (
    <div className="inline-flex rounded-xl bg-white/[0.05] p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={clsx(
            "rounded-[10px] font-medium transition",
            size === "sm" ? "px-2.5 py-1 text-[11.5px]" : "px-3 py-1.5 text-[12.5px]",
            o.value === value ? "bg-white/12 text-white shadow-sm" : "text-white/50 hover:text-white/80",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-[13px] text-white/45">{children}</div>;
}
