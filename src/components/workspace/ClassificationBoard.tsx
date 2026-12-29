"use client";

import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { CardHeader } from "@/components/ui/card";
import { CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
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
      <CardHeader>
        <CardTitle className="text-lg">Classification Board</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="flex flex-wrap gap-1 p-3 border-b border-border">
          {FILTERS.map((f) => {
            const isActive = filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "px-3 py-1.5 text-xs rounded-md transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {f.label} ({counts[f.value]})
              </button>
            );
          })}
        </div>
        <div className="p-3">
          {filtered.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">
              No {filter} requirements found.
            </p>
          ) : (
            <div className="space-y-2">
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
