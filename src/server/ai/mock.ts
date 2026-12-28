import "server-only";

import { AiProviderError, type AiProvider } from "./provider";

export class MockAiProvider implements AiProvider {
  readonly name = "mock";
  readonly model = "fixture";

  constructor() {
    if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test") {
      throw new AiProviderError("missing_configuration");
    }
  }

  async extract() {
    return { output: { candidates: [], missingDecisions: [] } };
  }
}
