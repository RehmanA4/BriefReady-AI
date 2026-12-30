import * as React from "react";
import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info";
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => {
    const variants = {
      default: "border-indigo-200 bg-indigo-50 text-indigo-800",
      secondary: "border-slate-200 bg-slate-100 text-slate-700",
      destructive: "border-rose-200 bg-rose-50 text-rose-800",
      outline: "border-input bg-card",
      success: "border-emerald-200 bg-emerald-50 text-emerald-800",
      warning: "border-amber-200 bg-amber-50 text-amber-900",
      info: "border-sky-200 bg-sky-50 text-sky-900",
    };

    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold",
          variants[variant ?? "default"],
          className,
        )}
        {...props}
      />
    );
  },
);
Badge.displayName = "Badge";

export { Badge };
export type { BadgeProps };
