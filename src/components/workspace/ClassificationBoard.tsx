"use client";

import { ListChecks } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useState } from "react";
import type { ClassifiedRequirement } from "@/domains/classification";
import { RequirementCard } from "./RequirementCard";

interface ClassificationBoardProps {
  requirements: ClassifiedRequirement[];
  sourceText: string;
  selectedRequirement: ClassifiedRequirement | null;
  onSelectRequirement: (requirement: ClassifiedRequirement) => void;
}

type Filter = "all" | ClassifiedRequirement["classification"];

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "All" },
  { value: "confirmed", label: "Confirmed" },
  { value: "unclear", label: "Unclear" },
];

export function ClassificationBoard({
  requirements,
  sourceText,
  selectedRequirement,
  onSelectRequirement,
}: ClassificationBoardProps) {
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = requirements.filter((req) => filter === "all" || req.classification === filter);

  const counts = {
    all: requirements.length,
    confirmed: requirements.filter((r) => r.classification === "confirmed").length,
    unclear: requirements.filter((r) => r.classification === "unclear").length,
  };

  return (
    <Card className="min-w-0 flex-1" role="region" aria-label="Classification Board">
      <CardHeader className="flex-row items-center gap-3">
        <span className="workspace-icon"><ListChecks aria-hidden="true" size={18} /></span>
        <div>
          <CardTitle>Classification Board</CardTitle>
          <p className="text-xs text-muted-foreground">Select a requirement to review its evidence.</p>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div role="group" aria-label="Filter requirements" className="flex flex-wrap gap-0.5 rounded-lg border border-border bg-background/80 p-1">
          {FILTERS.map((f) => {
            const isActive = filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilter(f.value)}
                className="workspace-filter"
              >
                {f.label} ({counts[f.value]})
              </button>
            );
          })}
        </div>
        <div className="xl:max-h-[32rem] xl:overflow-y-auto xl:overscroll-contain xl:px-1 xl:py-1">
          {filtered.length === 0 ? (
            <p className="workspace-empty">
              No {filter} requirements found.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((req) => (
                <RequirementCard
                  key={req.id}
                  requirement={req}
                  sourceText={sourceText}
                  onSelect={onSelectRequirement}
                  selectedId={selectedRequirement?.id ?? null}
                />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
