"use client";

import { cn } from "@/lib/utils";

export interface ClientRequestEditorProps {
  value: string;
  onChange: (value: string) => void;
  byteCount: number;
  maxBytes: number;
}

export function ClientRequestEditor({
  value,
  onChange,
  byteCount,
  maxBytes,
}: ClientRequestEditorProps) {
  const overLimit = byteCount > maxBytes;

  return (
    <div className="flex flex-col gap-2">
      <textarea
        aria-label="Client request"
        aria-describedby="request-size"
        aria-invalid={overLimit}
        value={value}
        className={cn(
          "flex-1 min-h-[240px] rounded-lg border border-input bg-background px-4 py-3 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          overLimit && "border-destructive",
        )}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Paste your client request here…"
        spellCheck={false}
      />
      <div id="request-size" className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
        <span>
          Request size {byteCount.toLocaleString()} / {maxBytes.toLocaleString()} bytes
        </span>
        {overLimit && (
          <span className="text-destructive font-medium">
            Exceeds limit by {(byteCount - maxBytes).toLocaleString()} bytes
          </span>
        )}
      </div>
    </div>
  );
}
