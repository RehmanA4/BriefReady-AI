import "server-only";

import { isIP } from "node:net";
import { getApiEnv } from "./env";
import { AiProviderError } from "./ai/provider";
import { readBoundedBody } from "./read-body";

const WINDOW_MS = 60_000;
const DAY_MS = 86_400_000;
const QUOTA_TIMEOUT_MS = 1_500;
let windowEnds = 0;
let requestsInWindow = 0;
let inFlight = 0;
const clientRequests = new Map<string, number>();

function limits() {
  const parsed = getApiEnv();
  if (!parsed.success || (process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "development" &&
      parsed.data.API_QUOTA_BACKEND !== "upstash")) throw new AiProviderError("protection_unavailable", true, 5);
  return parsed.data;
}

function vercelClient(request: Request) {
  if (process.env.VERCEL !== "1") return null;
  const address = request.headers.get("x-vercel-forwarded-for")?.trim();
  return address && isIP(address) ? address : null;
}

export function takeExtractionSlot(request: Request):
  | { kind: "limited"; retryAfterSeconds: number }
  | { kind: "allowed"; release: () => void } {
  const now = Date.now();
  const settings = limits();
  if (now >= windowEnds) {
    windowEnds = now + WINDOW_MS;
    requestsInWindow = 0;
    clientRequests.clear();
  }
  const client = vercelClient(request);
  const clientCount = client ? clientRequests.get(client) ?? 0 : 0;
  if (requestsInWindow >= settings.API_PROCESS_REQUESTS_PER_MINUTE ||
      (client && clientCount >= settings.API_CLIENT_REQUESTS_PER_MINUTE)) {
    return { kind: "limited", retryAfterSeconds: Math.ceil((windowEnds - now) / 1000) };
  }
  if (inFlight >= settings.API_PROCESS_CONCURRENCY) return { kind: "limited", retryAfterSeconds: 1 };

  requestsInWindow += 1;
  if (client) clientRequests.set(client, clientCount + 1);
  inFlight += 1;
  let released = false;
  return { kind: "allowed", release: () => {
    if (released) return;
    released = true;
    inFlight -= 1;
  } };
}

const consumeCounter = `
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
if current >= tonumber(ARGV[1]) then return 0 end
if current == 0 then
  redis.call("SET", KEYS[1], "1", "EX", ARGV[2])
else
  redis.call("INCR", KEYS[1])
end
return 1
`;

let memoryDay = -1;
const memoryCounters = { requests: 0, attempts: 0 };

export async function takeDailyQuota(kind: keyof typeof memoryCounters, signal: AbortSignal) {
  signal.throwIfAborted();
  const settings = limits();
  const now = Date.now();
  const day = Math.floor(now / DAY_MS);
  const retryAfter = Math.max(1, Math.ceil(((day + 1) * DAY_MS - now) / 1_000));
  const limit = kind === "requests" ? settings.API_DAILY_REQUEST_LIMIT : settings.AI_DAILY_ATTEMPT_LIMIT;
  let allowed: boolean;
  if (settings.API_QUOTA_BACKEND === "memory") {
    if (memoryDay !== day) {
      memoryDay = day;
      memoryCounters.requests = 0;
      memoryCounters.attempts = 0;
    }
    allowed = memoryCounters[kind] < limit;
    if (allowed) memoryCounters[kind] += 1;
  } else {
    const url = settings.UPSTASH_REDIS_REST_URL;
    const token = settings.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) throw new AiProviderError("protection_unavailable", true, 5);
    const quotaSignal = AbortSignal.any([signal, AbortSignal.timeout(QUOTA_TIMEOUT_MS)]);
    try {
      const response = await fetch(url, {
        method: "POST", redirect: "error", cache: "no-store", signal: quotaSignal,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(["EVAL", consumeCounter, 1, `${settings.API_QUOTA_NAMESPACE}:${kind}:${day}`, limit, retryAfter + 60]),
      });
      if (!response.ok) {
        void response.body?.cancel().catch(() => undefined);
        throw new Error("Quota request failed");
      }
      const value: unknown = JSON.parse(await readBoundedBody(response, 1024, quotaSignal));
      if (!value || typeof value !== "object" || !("result" in value) || (value.result !== 0 && value.result !== 1)) {
        throw new Error("Invalid quota result");
      }
      allowed = value.result === 1;
    } catch {
      signal.throwIfAborted();
      throw new AiProviderError("protection_unavailable", true, 5);
    }
  }
  if (!allowed) {
    throw new AiProviderError(kind === "requests" ? "daily_quota_exhausted" : "provider_budget_exhausted", true, retryAfter);
  }
}
