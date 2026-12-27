export interface ParsedSseFrame {
  event: string;
  data: unknown;
}

/**
 * Parse a single raw SSE frame (lines between blank-line boundaries).
 * - Ignores comments/heartbeats (`: ...`).
 * - Joins multi-line `data:` fields with newlines.
 * - Safely preserves non-JSON payloads as `{ raw }` instead of throwing.
 */
export function parseAiSseFrame(rawFrame: string): ParsedSseFrame | null {
  if (typeof rawFrame !== 'string' || !rawFrame.trim()) {
    return null;
  }

  let event = 'message';
  const dataLines: string[] = [];

  for (const line of rawFrame.split(/\r?\n/)) {
    if (!line || line.startsWith(':')) {
      continue;
    }
    const sep = line.indexOf(':');
    const field = sep === -1 ? line : line.slice(0, sep);
    let value = sep === -1 ? '' : line.slice(sep + 1);
    if (value.startsWith(' ')) {
      value = value.slice(1);
    }
    if (field === 'event') {
      event = value.trim() || 'message';
    } else if (field === 'data') {
      dataLines.push(value);
    }
  }

  if (dataLines.length === 0) {
    return null;
  }

  const raw = dataLines.join('\n');
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    data = { raw };
  }
  return { event, data };
}

/**
 * Incremental SSE buffer parser.
 * Handles:
 * - Incomplete chunks split across multiple network reads
 * - Multiple complete SSE events delivered in a single chunk
 * - CRLF (`\r\n`) and LF (`\n`) line endings
 */
export class SseStreamParser {
  private buffer = '';

  push(chunk: string): ParsedSseFrame[] {
    if (!chunk) {
      return [];
    }
    this.buffer += chunk;
    this.buffer = this.buffer.replace(/\r\n/g, '\n');

    const frames: ParsedSseFrame[] = [];
    let boundary = this.buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const rawFrame = this.buffer.slice(0, boundary);
      this.buffer = this.buffer.slice(boundary + 2);
      const parsed = parseAiSseFrame(rawFrame);
      if (parsed) {
        frames.push(parsed);
      }
      boundary = this.buffer.indexOf('\n\n');
    }
    return frames;
  }

  flush(): ParsedSseFrame[] {
    this.buffer = this.buffer.replace(/\r\n/g, '\n');
    if (!this.buffer.trim()) {
      this.buffer = '';
      return [];
    }
    const parsed = parseAiSseFrame(this.buffer);
    this.buffer = '';
    return parsed ? [parsed] : [];
  }

  reset(): void {
    this.buffer = '';
  }
}
