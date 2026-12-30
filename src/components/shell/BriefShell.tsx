import { Files, HardDrive, LayoutGrid } from "lucide-react";
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BriefShellProps {
  children: ReactNode;
  className?: string;
}

export function BriefShell({ children, className }: BriefShellProps) {
  return (
    <div id="top" className={cn("flex min-h-screen flex-col", className)}>
      <a href="#workspace" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">Skip to workspace</a>
      <header className="sticky top-0 z-40 border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-[88rem] items-center justify-between gap-3 px-4 sm:px-8">
          <a href="#top" className="flex min-w-0 items-center gap-2.5 rounded-md">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[0.65rem] bg-primary text-primary-foreground shadow-sm">
              <Files aria-hidden="true" size={19} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[0.98rem] leading-tight font-bold tracking-tight sm:text-[1.05rem]">BriefReady AI</span>
              <span className="text-[0.69rem] leading-tight text-muted-foreground sm:text-xs">Clarity Before Code</span>
            </span>
          </a>
          <nav aria-label="Workspace navigation" className="flex shrink-0 items-center gap-1.5 text-sm font-semibold">
            <a href="#workspace" className="hidden min-h-9 items-center gap-2 rounded-lg px-3 text-muted-foreground hover:bg-muted hover:text-foreground sm:inline-flex">
              <LayoutGrid aria-hidden="true" size={16} /> Workspace
            </a>
            <a href="#local-workspace" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground sm:px-3 sm:text-sm">
              <HardDrive aria-hidden="true" size={15} /> Local settings
            </a>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
