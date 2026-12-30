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
          "min-h-28 w-full resize-y rounded-lg border border-input bg-background/60 px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:min-h-48",
          overLimit && "border-destructive",
        )}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Paste your client request here…"
        spellCheck={false}
      />
      <div id="request-size" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>Request size</span>
        <span className="tabular-nums">{byteCount.toLocaleString()} / {maxBytes.toLocaleString()} bytes</span>
        {overLimit && (
          <span className="text-destructive font-medium">
            Exceeds limit by {(byteCount - maxBytes).toLocaleString()} bytes
          </span>
        )}
      </div>
    </div>
  );
}
