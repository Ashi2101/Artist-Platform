import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "../lib/utils";

interface QuickActionProps {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
  variant?: "default" | "gradient" | "success" | "warning";
  className?: string;
}

const VARIANT_STYLES = {
  default: {
    iconBg: "bg-muted text-foreground",
    border: "border-border hover:border-foreground/30",
  },
  gradient: {
    iconBg:
      "bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] text-white",
    border: "border-border hover:border-[var(--gradient-2)]/50",
  },
  success: {
    iconBg: "bg-success/15 text-success",
    border: "border-border hover:border-success/50",
  },
  warning: {
    iconBg: "bg-warning/15 text-warning",
    border: "border-border hover:border-warning/50",
  },
} as const;

export function QuickAction({
  href,
  icon: Icon,
  title,
  description,
  variant = "default",
  className,
}: QuickActionProps) {
  const styles = VARIANT_STYLES[variant];
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-0.5",
        styles.border,
        className,
      )}
    >
      <div
        className={cn(
          "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
          styles.iconBg,
        )}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm flex items-center gap-1.5">
          {title}
          <ArrowRight className="h-3.5 w-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
          {description}
        </p>
      </div>
    </Link>
  );
}