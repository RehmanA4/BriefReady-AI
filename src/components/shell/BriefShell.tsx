import Link from "next/link";
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BriefShellProps {
  children: ReactNode;
  className?: string;
}

export function BriefShell({ children, className }: BriefShellProps) {
  return (
    <div className={cn("flex flex-col h-full", className)}>
      <header className="border-b border-border bg-background/95 backdrop-blur sticky top-0 z-50">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-xl font-bold tracking-tight">BriefReady AI</span>
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Clarity Before Code
            </span>
          </div>
          <nav className="flex items-center gap-4">
            <Link href="/" className="text-sm font-medium hover:text-primary transition-colors">
              Home
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
