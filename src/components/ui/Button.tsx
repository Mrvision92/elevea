import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "quiet";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap select-none transition-[background-color,color,box-shadow,transform,filter] duration-200 ease-[var(--ease-spring)] active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:pointer-events-none";

const variants: Record<Variant, string> = {
  primary:
    "bg-[linear-gradient(105deg,#5a1ecb_0%,#7a36ea_52%,#9756f6_100%)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),var(--shadow-glow)] hover:brightness-110 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_14px_34px_-10px_rgb(122_54_234/0.6)]",
  secondary: "bg-white text-ink ring-1 ring-inset ring-black/10 shadow-[0_1px_2px_rgb(29_29_31/0.06)] hover:ring-black/20",
  ghost: "text-ink hover:bg-black/5",
  quiet: "text-brand hover:text-brand-ink underline-offset-4 hover:underline px-0!",
  danger: "bg-danger text-white hover:brightness-95",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-[0.9375rem]",
  lg: "h-14 px-8 text-[1.0625rem]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size; children: ReactNode }) {
  return (
    <Link className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}
