import { cn } from "@/lib/utils";

export function Badge({ children, tone = "neutral", className }: {
  children: React.ReactNode; tone?: "neutral" | "primary" | "success" | "warning" | "danger"; className?: string;
}) {
  const tones = { neutral: "", primary: "badge-primary", success: "badge-success", warning: "badge-warning", danger: "badge-danger" };
  return <span className={cn("badge", tones[tone], className)}>{children}</span>;
}

export function Field({ label, children, hint, className }: {
  label: string; children: React.ReactNode; hint?: string; className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-[var(--muted)]">{hint}</span>}
    </label>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("card", className)}>{children}</div>;
}
