import "server-only";

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;
const MAX_CONCURRENT_EXTRACTIONS = 4;
let windowEnds = 0;
let requestsInWindow = 0;
let inFlight = 0;

export function takeExtractionSlot():
  | { kind: "limited"; retryAfterSeconds: number }
  | { kind: "allowed"; release: () => void } {
  const now = Date.now();
  if (now >= windowEnds) {
    windowEnds = now + WINDOW_MS;
    requestsInWindow = 0;
  }
  if (requestsInWindow >= MAX_REQUESTS_PER_WINDOW) {
    return { kind: "limited", retryAfterSeconds: Math.ceil((windowEnds - now) / 1000) };
  }
  if (inFlight >= MAX_CONCURRENT_EXTRACTIONS) return { kind: "limited", retryAfterSeconds: 1 };

  requestsInWindow += 1;
  inFlight += 1;
  return { kind: "allowed", release: () => { inFlight -= 1; } };
}
