import { BriefShell } from "@/components/shell/BriefShell";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <BriefShell>
      <div className="flex flex-col items-center justify-center px-6 py-12">
        <h1 className="text-4xl font-bold tracking-tight text-center">
          BriefReady AI
        </h1>
        <p className="mt-4 text-lg text-muted-foreground text-center max-w-2xl">
          Clarity Before Code — Convert incomplete client requests into editable
          project briefs, separating confirmed requirements, unclear wording and
          missing decisions.
        </p>
        <div className="mt-8 flex items-center gap-4">
          <Button disabled>Start New Brief</Button>
        </div>
      </div>
    </BriefShell>
  );
}
