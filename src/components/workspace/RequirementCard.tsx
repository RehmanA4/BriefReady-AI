"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ChevronRight, Quote, TriangleAlert } from "lucide-react";
import type { ClassifiedRequirement } from "@/domains/classification";
import { matchesSourceQuotation } from "@/domains/offsets";

interface RequirementCardProps {
  requirement: ClassifiedRequirement;
  sourceText: string;
  onSelect: (requirement: ClassifiedRequirement) => void;
  selectedId: string | null;
}

export function RequirementCard({
  requirement,
  sourceText,
  onSelect,
  selectedId,
}: RequirementCardProps) {
  const { classification, description, category, evidenceStrength, context, reason, provenance, conflictStatus, quotation, start, end } = requirement;
  const isSelected = selectedId === requirement.id;
  const confirmed = classification === "confirmed";
  const label = confirmed ? "Confirmed" : "Unclear";
  const hasConflict = conflictStatus === "open";

  return (
    <button
      type="button"
      className={cn(
        "block w-full cursor-pointer rounded-lg border p-3 text-left [overflow-wrap:anywhere] motion-safe:transition-colors",
        isSelected ? "border-indigo-400 bg-indigo-50/65" : "border-border bg-card hover:border-indigo-300 hover:bg-accent/50",
      )}
      onClick={() => onSelect(requirement)}
      aria-label={`${label} ${description}`}
      aria-pressed={isSelected}
    >
      <span className="mb-2 flex items-start justify-between gap-2">
        <span className="flex flex-wrap gap-1.5">
          <Badge variant={confirmed ? "success" : "warning"}>
            <span aria-hidden="true" className={cn("size-1.5 rounded-full", confirmed ? "bg-emerald-600" : "bg-amber-600")} />
            {label}
          </Badge>
          {context !== "none" && (
            <Badge variant="secondary">{context === "negated" ? "Negated" : "Conditional"}</Badge>
          )}
          {hasConflict && (
            <Badge variant="destructive"><TriangleAlert aria-hidden="true" size={12} /> Conflict</Badge>
          )}
        </span>
        <ChevronRight aria-hidden="true" size={18} className={cn("mt-0.5 shrink-0", isSelected ? "text-primary" : "text-slate-500")} />
      </span>
      <span className="block text-sm leading-snug font-semibold text-foreground">{description}</span>
      <span className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs leading-relaxed text-muted-foreground">
        <span className="capitalize">{category.replace(/-/g, " ")}</span>
        <span aria-hidden="true">·</span>
        <span>{provenance === "both" ? "AI + rules" : provenance.replace(/-/g, " ")}</span>
        <span aria-hidden="true">·</span>
        <span>{evidenceStrength} evidence</span>
      </span>
      <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{reason}</span>
      {hasConflict && (
        <span className="mt-1 block text-xs font-medium text-rose-800">Unresolved conflict with related requirements.</span>
      )}
      {quotation && start !== null && end !== null && matchesSourceQuotation(sourceText, { start, end }, quotation) && (
        <span className="mt-2 flex items-start gap-1.5 border-t border-border pt-2 text-xs leading-relaxed text-muted-foreground">
          <Quote aria-hidden="true" size={13} className="mt-0.5 shrink-0 text-primary" />
          <span><span className="sr-only">Source quotation </span>{quotation}</span>
        </span>
      )}
    </button>
  );
}
