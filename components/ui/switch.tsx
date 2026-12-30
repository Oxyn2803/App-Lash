"use client";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

export function Switch({ checked, onCheckedChange, id, className }: {
  checked: boolean; onCheckedChange: (v: boolean) => void; id?: string; className?: string;
}) {
  return (
    <SwitchPrimitive.Root
      id={id} checked={checked} onCheckedChange={onCheckedChange}
      className={cn("relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] transition-colors data-[state=checked]:bg-[var(--primary)] data-[state=unchecked]:bg-[var(--surface-2)]", className)}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[1.375rem]" />
    </SwitchPrimitive.Root>
  );
}
