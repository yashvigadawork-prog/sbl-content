import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  primary: "bg-ink text-on-ink hover:bg-ink/88 shadow-1",
  secondary: "bg-surface text-ink border border-line-strong hover:bg-surface-2 hover:border-ink-3 shadow-1",
  ghost: "text-ink-2 hover:text-ink hover:bg-sunken",
  danger: "bg-surface text-danger border border-danger/50 hover:bg-danger-tint",
};
const SIZE: Record<Size, string> = {
  sm: "h-8 px-3 text-[14px] gap-1.5 rounded-md",
  md: "h-10 px-4 text-[15px] gap-2 rounded-lg",
  lg: "h-12 px-5 text-[16px] gap-2 rounded-lg",
};

/** Button look for links (avoids nesting a button inside an anchor). */
export function buttonClasses(variant: Variant = "secondary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center font-medium whitespace-nowrap select-none",
    "transition-[background-color,border-color,color,transform] duration-150 ease-out active:translate-y-px",
    "disabled:opacity-45 disabled:pointer-events-none aria-disabled:opacity-45 aria-disabled:pointer-events-none",
    VARIANT[variant], SIZE[size], className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={buttonClasses(variant, size, className)}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
