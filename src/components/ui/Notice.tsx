import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "info" | "success" | "warning" | "danger";
const tones: Record<Tone, string> = {
  info: "bg-brand-soft text-ink border-brand-line/70",
  success: "bg-success-soft text-ink border-success/15",
  warning: "bg-warning-soft text-ink border-warning/15",
  danger: "bg-danger-soft text-ink border-danger/15",
};

export function Notice({
  tone = "info",
  title,
  children,
  className,
  role,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  return (
    <div role={role} className={cn("rounded-[20px] border px-4 py-3.5 text-[0.9375rem]", tones[tone], className)}>
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? <div className={cn(title ? "mt-1 text-ink-2" : "text-ink-2")}>{children}</div> : null}
    </div>
  );
}
