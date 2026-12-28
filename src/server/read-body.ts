import "server-only";

export class BodyTooLargeError extends Error {}
export class BodyEncodingError extends Error {}

function decodeUtf8(decoder: TextDecoder, value?: Uint8Array) {
  try {
    return decoder.decode(value, { stream: value !== undefined });
  } catch {
    throw new BodyEncodingError();
  }
}

export async function readBoundedBody(
  message: Request | Response,
  maxBytes: number,
  signal: AbortSignal,
): Promise<string> {
  signal.throwIfAborted();
  if (!message.body) return "";

  const reader = message.body.getReader();
  const stopReading = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener("abort", stopReading, { once: true });
  try {
    if (Number(message.headers.get("content-length")) > maxBytes) {
      throw new BodyTooLargeError();
    }
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const parts: string[] = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new BodyTooLargeError();
      parts.push(decodeUtf8(decoder, value));
    }
    parts.push(decodeUtf8(decoder));
    return parts.join("");
  } catch (error) {
    stopReading();
    throw error;
  } finally {
    signal.removeEventListener("abort", stopReading);
    reader.releaseLock();
  }
}
