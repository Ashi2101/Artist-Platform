import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "../lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  hint?: string;
  href?: string;
  variant?: "default" | "gradient";
  highlight?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  href,
  variant = "default",
  highlight = false,
  className,
}: StatCardProps) {
  const content = (
    <div
      className={cn(
        "group relative rounded-xl border bg-card p-5 shadow-sm transition-all duration-200 h-full",
        highlight
          ? "border-[var(--gradient-2)]/40 hover:border-[var(--gradient-2)]/60"
          : "border-border hover:border-foreground/20 hover:shadow-md",
        href && "cursor-pointer hover:-translate-y-0.5",
        className,
      )}
    >
      <div className="flex items-start justify-between mb-3">
        <div
          className={cn(
            "w-9 h-9 rounded-lg flex items-center justify-center",
            variant === "gradient"
              ? "bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] text-white"
              : "bg-muted text-foreground",
          )}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className="text-2xl font-bold tracking-tight truncate">{value}</p>
      {hint && (
        <p className="text-xs text-muted-foreground mt-1 truncate">{hint}</p>
      )}
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }
  return content;
}