import { ArrowRight, ClipboardList, ScanText, ShieldCheck } from "lucide-react";

const stages = [
  { icon: ScanText, name: "Extract", description: "Find requirements in the client request." },
  { icon: ShieldCheck, name: "Verify", description: "Check the evidence and resolve open decisions." },
  { icon: ClipboardList, name: "Deliver", description: "Prepare the brief and checklist for handoff." },
];

export function WorkspaceIntro() {
  return (
    <section aria-labelledby="workspace-title" className="mb-5 space-y-5 sm:mb-7 sm:space-y-6">
      <div className="max-w-3xl">
        <h1 id="workspace-title" className="text-[2rem] leading-[1.12] font-bold tracking-[-0.045em] sm:text-[2.8rem]">
          Turn requests into <span className="text-primary">clear scope.</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:mt-3 sm:text-base">
          Find what’s confirmed, flag what’s unclear, and turn the evidence into an editable project brief.
        </p>
      </div>
      <ol aria-label="Requirements workflow" className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(32,37,63,0.04)]">
        {stages.map(({ icon: Icon, name, description }, index) => (
          <li key={name} className="flex min-w-0 flex-col items-center gap-2 px-2 py-2.5 text-center sm:flex-row sm:gap-3 sm:px-4 sm:py-4 sm:text-left lg:px-5">
            <span className="workspace-icon size-8 sm:size-10"><Icon aria-hidden="true" size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold sm:text-sm">{name}</p>
              <p className="mt-0.5 hidden text-xs leading-relaxed text-muted-foreground sm:block">{description}</p>
            </div>
            {index < stages.length - 1 && <ArrowRight aria-hidden="true" size={15} className="hidden shrink-0 text-indigo-400 lg:block" />}
          </li>
        ))}
      </ol>
    </section>
  );
}
