import { Inbox } from "lucide-react";

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
        <Inbox size={22} strokeWidth={1.6} />
      </div>
      <div>
        <p className="font-display text-lg">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-xs text-sm text-[var(--muted)]">{description}</p>}
      </div>
      {action}
    </div>
  );
}
