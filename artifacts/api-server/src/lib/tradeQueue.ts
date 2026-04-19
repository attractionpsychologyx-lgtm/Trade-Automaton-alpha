/**
 * Trade execution background queue + helpers.
 *
 * In-process async job runner used by the webhook to acknowledge TradingView
 * within ~10 ms while the actual exchange calls happen in the background.
 *
 * Design intentionally avoids Redis/BullMQ for v1: Node's event loop already
 * gives us fan-out parallelism (`Promise.allSettled`) and `setImmediate`
 * defers work past the current macrotask so the HTTP response flushes first.
 *
 * The module is structured so a future Redis-backed driver can drop in by
 * replacing the body of `enqueueTradeBatch` without touching callers.
 */
import { logger } from "./logger";

/**
 * Run a job after the current request's response has been flushed.
 * Errors inside the job are swallowed (and logged) so they cannot crash the
 * Node process or surface to the original HTTP caller.
 */
export function enqueueTradeBatch(label: string, job: () => Promise<void>): void {
  setImmediate(() => {
    const startedAt = Date.now();
    job()
      .then(() => {
        logger.info({ label, total_ms: Date.now() - startedAt }, "Background trade batch finished");
      })
      .catch((err) => {
        logger.error({ err, label, total_ms: Date.now() - startedAt }, "Background trade batch crashed");
      });
  });
}

interface RetryOptions {
  attempts?: number;
  baseDelayMs?: number;
  /** Return false to abort retrying for non-transient errors. */
  isRetryable?: (err: unknown) => boolean;
}

/**
 * Retry an async function with exponential backoff + small jitter.
 * Defaults: 3 total attempts, 200 ms base, doubles each step.
 */
export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const attempts = Math.max(1, opts.attempts ?? 3);
  const base = Math.max(10, opts.baseDelayMs ?? 200);
  let lastErr: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const isLast = attempt === attempts;
      const retryable = opts.isRetryable ? opts.isRetryable(err) : true;
      if (isLast || !retryable) break;
      const delay = base * 2 ** (attempt - 1) + Math.floor(Math.random() * 50);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

/**
 * Heuristic: did this result/error look like a transient failure worth retrying?
 * Conservatively retries on network / rate-limit / 5xx style messages only.
 */
export function isTransientFailure(messageOrErr: unknown): boolean {
  const msg =
    typeof messageOrErr === "string"
      ? messageOrErr
      : messageOrErr instanceof Error
        ? messageOrErr.message
        : "";
  if (!msg) return false;
  const m = msg.toLowerCase();
  return (
    m.includes("timeout") ||
    m.includes("timed out") ||
    m.includes("etimedout") ||
    m.includes("econnreset") ||
    m.includes("econnrefused") ||
    m.includes("enotfound") ||
    m.includes("network") ||
    m.includes("socket hang up") ||
    m.includes("rate limit") ||
    m.includes("too many requests") ||
    m.includes("429") ||
    m.includes("502") ||
    m.includes("503") ||
    m.includes("504")
  );
}
