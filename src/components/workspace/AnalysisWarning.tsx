"use client";

export function AnalysisWarning() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <div className="font-medium">Data Sensitivity Warning</div>
      <div className="mt-1">
        Analyze sends the request to an external AI provider. The hosted NVIDIA trial may record inputs and outputs and use them to improve its services.
        Use synthetic or nonconfidential text. Keep secrets, API keys, and personal data out of the request.
      </div>
    </div>
  );
}
