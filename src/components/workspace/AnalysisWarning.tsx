"use client";

import { ChevronDown, ShieldCheck } from "lucide-react";

export function AnalysisWarning() {
  return (
    <details className="group rounded-lg border border-border bg-background/65">
      <summary className="flex cursor-pointer list-none items-start gap-2.5 rounded-lg px-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <ShieldCheck aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-primary" />
        <span className="flex-1">
          <span className="block text-xs font-semibold text-foreground">Privacy &amp; AI processing</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
            Analyze sends your text to an external AI provider. Keep secrets and personal data out.
          </span>
        </span>
        <ChevronDown aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform" />
      </summary>
      <p className="border-t border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
        The hosted NVIDIA trial may record inputs and outputs and use them to improve its services. Use synthetic or nonconfidential text. Don’t include API keys or other sensitive information. Local saving is separate from AI processing.
      </p>
    </details>
  );
}
