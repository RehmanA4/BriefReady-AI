/**
 * UTF-16 character offset conventions.
 *
 * All offsets are JavaScript string indices (UTF-16 code units), consistent
 * with `String.prototype.slice`, `substring`, `charCodeAt`, etc.
 *
 * - `start` is inclusive, `end` is exclusive.
 * - Offsets are always >= 0 and <= source length.
 * - For surrogate pairs, each surrogate counts as one code unit.
 * - `start === end` denotes an empty span (caret position).
 */

export type CharOffset = number;

export interface SourceLocation {
  /** Inclusive start offset (UTF-16 code units). */
  start: CharOffset;
  /** Exclusive end offset (UTF-16 code units). */
  end: CharOffset;
}

export function isValidOffset(offset: CharOffset, sourceLength: number): boolean {
  return Number.isInteger(offset) && offset >= 0 && offset <= sourceLength;
}

export function isValidSpan(span: SourceLocation, sourceLength: number): boolean {
  return (
    isValidOffset(span.start, sourceLength) &&
    isValidOffset(span.end, sourceLength) &&
    span.start <= span.end
  );
}

export function spanText(source: string, span: SourceLocation): string {
  if (!isValidSpan(span, source.length)) {
    throw new Error(`Invalid source span: ${JSON.stringify(span)} for length ${source.length}`);
  }
  return source.slice(span.start, span.end);
}

/** Check a claimed quotation against the original source without normalizing it. */
export function matchesSourceQuotation(
  source: string,
  span: SourceLocation,
  quotation: string,
): boolean {
  return (
    quotation.trim().length > 0 &&
    isValidSpan(span, source.length) &&
    source.slice(span.start, span.end) === quotation
  );
}
