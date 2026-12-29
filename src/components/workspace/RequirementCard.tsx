"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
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

  const hasConflict = conflictStatus === "open";

  return (
    <Card
      className={cn(
        "cursor-pointer rounded-lg border transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 [overflow-wrap:anywhere]",
        isSelected ? "border-primary bg-primary/5" : "border-border",
      )}
      onClick={() => onSelect(requirement)}
      role="button"
      aria-pressed={isSelected}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(requirement);
        }
      }}
    >
      <CardHeader className="flex flex-row items-start justify-between p-4 pb-2">
        <div className="flex flex-wrap items-start gap-2">
          <Badge variant={classificationVariant(classification)}>
            {classification.charAt(0).toUpperCase() + classification.slice(1)}
          </Badge>
          {context && context !== "none" && (
            <Badge variant="secondary" className="ml-1 text-xs border border-muted">
              {context === "negated" ? "Negated" : context === "conditional" ? "Conditional" : context}
            </Badge>
          )}
          {hasConflict && (
            <Badge variant="destructive" className="ml-1 text-xs border border-destructive/50">
              Conflict
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-4">
        <p className="text-sm leading-relaxed mb-3">{description}</p>
        <div className="flex flex-wrap gap-2 mb-3">
          <span className="text-xs text-muted-foreground">Category:</span>
          <span className="text-xs font-medium capitalize">{category.replace(/-/g, " ")}</span>
          <span className="text-xs text-muted-foreground">Provenance:</span>
          <span className="text-xs font-medium capitalize">{provenance.replace(/-/g, " ")}</span>
          {evidenceStrength && (
            <>
              <span className="text-xs text-muted-foreground">Evidence:</span>
              <Badge variant={evidenceStrengthVariant(evidenceStrength)}>{evidenceStrength}</Badge>
            </>
          )}
        </div>
        <div className="mb-3">
          <span className="text-xs text-muted-foreground block mb-1">Reason:</span>
          <p className="text-sm">{reason}</p>
        </div>
        {hasConflict && (
          <div className="flex items-start gap-2 mb-3 p-2 rounded-lg bg-red-50 border border-red-100">
            <span className="mr-2 h-4 w-4 text-red-600 shrink-0">⚠</span>
            <span className="text-sm text-red-700">
              Unresolved conflict with related requirement(s). Values remain independently represented.
            </span>
          </div>
        )}
        {quotation && start !== null && end !== null && matchesSourceQuotation(sourceText, { start, end }, quotation) && (
          <div className="pt-2 border-t border-border">
            <span className="text-xs text-muted-foreground block mb-1">Source quotation:</span>
            <p className="text-sm italic">{quotation}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function classificationVariant(classification: ClassifiedRequirement["classification"]): "default" | "secondary" | "destructive" {
  switch (classification) {
    case "confirmed": return "default";
    case "unclear": return "secondary";
  }
}

function evidenceStrengthVariant(strength: string): "default" | "secondary" | "destructive" {
  switch (strength) {
    case "strong": return "default";
    case "moderate": return "secondary";
    case "weak": return "destructive";
    default: return "default";
  }
}
