"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function FormDialog({
  title, description, triggerLabel, triggerIcon: Icon = Plus, triggerVariant = "primary",
  children, open, onOpenChange, wide,
}: {
  title: string; description?: string; triggerLabel?: string; triggerIcon?: React.ComponentType<{ size?: number }>;
  triggerVariant?: "primary" | "outline" | "ghost"; children: (close: () => void) => React.ReactNode;
  open?: boolean; onOpenChange?: (v: boolean) => void; wide?: boolean;
}) {
  const [internal, setInternal] = useState(false);
  const isOpen = open ?? internal;
  const setOpen = onOpenChange ?? setInternal;
  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {triggerLabel && (
        <DialogTrigger asChild>
          <button className={cn("btn", triggerVariant === "primary" ? "btn-primary" : triggerVariant === "outline" ? "btn-outline" : "btn-ghost", !triggerLabel && "btn-icon")}>
            <Icon size={17} /> {triggerLabel}
          </button>
        </DialogTrigger>
      )}
      <DialogContent className={wide ? "sm:max-w-2xl" : undefined}>
        <DialogHeader title={title} description={description} />
        {children(() => setOpen(false))}
      </DialogContent>
    </Dialog>
  );
}
