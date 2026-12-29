import { z } from "zod";

// Set this before constructing browser schemas so Zod does not probe eval under CSP.
if (typeof window !== "undefined") z.config({ jitless: true });

export { z };
