import { and, eq, isNotNull, lt, lte, gt, or, sql } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { logger } from "./logger";
import {
  sendSubscriptionExpiringEmail,
  sendSubscriptionExpiredEmail,
} from "./emailService";

/**
 * Periodic watchdog that:
 *   1. Sends 3-day, 1-day, and 0-day "your subscription is about to expire"
 *      emails (each user gets each stage at most once, tracked via
 *      `last_expiry_notice_stage`).
 *   2. At expiry (NOW() >= subscription_expires_at) flips
 *      `is_subscribed = false` and sends a final "subscription expired" email
 *      with a renewal link.
 *
 * Runs every WATCHDOG_INTERVAL_MS. Idempotent — safe to run multiple times
 * per minute; will not re-send an email it already sent for the same stage.
 */

const WATCHDOG_INTERVAL_MS = 60 * 60 * 1000; // hourly
const FIRST_RUN_DELAY_MS = 30 * 1000; // 30s after boot
const DAY_MS = 24 * 60 * 60 * 1000;

type Stage = "T-3" | "T-1" | "T-0" | "EXPIRED";

async function processStage(stage: Stage) {
  const now = new Date();

  let lowerBound: Date;
  let upperBound: Date;

  if (stage === "T-3") {
    lowerBound = new Date(now.getTime() + 2 * DAY_MS);
    upperBound = new Date(now.getTime() + 3 * DAY_MS);
  } else if (stage === "T-1") {
    lowerBound = new Date(now.getTime() + 0 * DAY_MS);
    upperBound = new Date(now.getTime() + 1 * DAY_MS);
  } else if (stage === "T-0") {
    // Wide 24h window so a missed tick (server restart, deploy, watchdog
    // crash) doesn't permanently skip a user's same-day notice. The
    // last_expiry_notice_stage column makes this idempotent — once "T-0"
    // is recorded the user can't be re-notified.
    lowerBound = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    upperBound = now;
  } else {
    // EXPIRED — picked up by a separate query below.
    return;
  }

  const candidates = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      name: usersTable.name,
      expiresAt: usersTable.subscriptionExpiresAt,
      lastStage: usersTable.lastExpiryNoticeStage,
    })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.isSubscribed, true),
        eq(usersTable.isBanned, false),
        isNotNull(usersTable.subscriptionExpiresAt),
        gt(usersTable.subscriptionExpiresAt, lowerBound),
        lte(usersTable.subscriptionExpiresAt, upperBound),
      ),
    );

  for (const u of candidates) {
    if (u.lastStage === stage) continue; // already notified
    if (!u.expiresAt) continue;
    try {
      await sendSubscriptionExpiringEmail(u.email, u.name, u.expiresAt, stage);
      await db
        .update(usersTable)
        .set({ lastExpiryNoticeStage: stage, lastExpiryNoticeAt: now })
        .where(eq(usersTable.id, u.id));
      logger.info({ userId: u.id, stage }, "Sent expiry warning email");
    } catch (err) {
      logger.warn({ err, userId: u.id, stage }, "Failed to send expiry warning email");
    }
  }
}

async function processExpired() {
  const now = new Date();
  const expired = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      name: usersTable.name,
      expiresAt: usersTable.subscriptionExpiresAt,
    })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.isSubscribed, true),
        isNotNull(usersTable.subscriptionExpiresAt),
        lt(usersTable.subscriptionExpiresAt, now),
      ),
    );

  for (const u of expired) {
    try {
      // Conditional update: only flip if the user is still expired AND still
      // marked subscribed. This prevents a race where the user renews
      // between our SELECT and our UPDATE — without the guard we would
      // overwrite the renewal with isSubscribed=false. The .returning()
      // count tells us whether the flip actually happened, so we only send
      // the "expired" email when we genuinely flipped them.
      const flipped = await db
        .update(usersTable)
        .set({
          isSubscribed: false,
          lastExpiryNoticeStage: "EXPIRED",
          lastExpiryNoticeAt: now,
        })
        .where(
          and(
            eq(usersTable.id, u.id),
            eq(usersTable.isSubscribed, true),
            isNotNull(usersTable.subscriptionExpiresAt),
            lt(usersTable.subscriptionExpiresAt, now),
          ),
        )
        .returning({ id: usersTable.id });
      if (flipped.length === 0) {
        // User renewed between our SELECT and UPDATE — leave them alone.
        continue;
      }
      if (u.expiresAt) {
        await sendSubscriptionExpiredEmail(u.email, u.name, u.expiresAt);
      }
      logger.info({ userId: u.id }, "Subscription expired — flag flipped, email sent");
    } catch (err) {
      logger.warn({ err, userId: u.id }, "Failed to process expired subscription");
    }
  }
}

async function tick() {
  try {
    await processStage("T-3");
    await processStage("T-1");
    await processStage("T-0");
    await processExpired();
  } catch (err) {
    logger.error({ err }, "subscriptionExpiryWatchdog tick failed");
  }
}

export function startSubscriptionExpiryWatchdog() {
  logger.info("Starting subscription expiry watchdog (hourly)");
  setTimeout(() => {
    tick().catch(() => {});
    setInterval(() => {
      tick().catch(() => {});
    }, WATCHDOG_INTERVAL_MS);
  }, FIRST_RUN_DELAY_MS);
}
