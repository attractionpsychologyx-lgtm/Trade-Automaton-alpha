import { setDefaultResultOrder } from "dns";
setDefaultResultOrder("ipv4first");

import app from "./app";
import { logger } from "./lib/logger";
import { bootstrapDefaultStrategy } from "./routes/strategies";
import { startMaxTradeDurationWatchdog } from "./lib/maxTradeDurationWatchdog";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  try {
    await bootstrapDefaultStrategy();
    logger.info("Default strategy bootstrap check complete");
  } catch (bootstrapErr) {
    logger.warn({ err: bootstrapErr }, "Failed to bootstrap default strategy");
  }

  // Periodic safety net: any strategy that's been "in position" longer
  // than its admin-configured maxTradeDurationMinutes gets force-flatted
  // (reduce-only close) on every account that subscribes to it. Protects
  // against missed exit webhooks (TradingView outage, server downtime,
  // misconfigured alerts, etc.).
  startMaxTradeDurationWatchdog();
});
