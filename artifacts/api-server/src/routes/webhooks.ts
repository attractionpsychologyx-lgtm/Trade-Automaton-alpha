import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, paymentGatewaysTable } from "@workspace/db";
import { getProvider, activatePayment, rejectPayment } from "../lib/payments";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.post("/webhooks/:gateway", async (req, res): Promise<void> => {
  const name = req.params.gateway;
  const provider = getProvider(name);
  if (!provider) {
    res.status(404).json({ error: "Unknown gateway" });
    return;
  }

  const [gateway] = await db.select().from(paymentGatewaysTable).where(eq(paymentGatewaysTable.name, name));
  if (!gateway || !gateway.enabled) {
    res.status(404).json({ error: "Gateway not enabled" });
    return;
  }

  const rawBody: Buffer = (req as any).rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));

  try {
    const result = await provider.verifyWebhook({
      gateway,
      headers: req.headers as any,
      rawBody,
      body: req.body,
    });

    if (result.status === "approved" && result.invoiceNumber) {
      const r = await activatePayment(result.invoiceNumber, result.providerRef);
      logger.info({ gateway: name, invoice: result.invoiceNumber, activated: r.activated, reason: r.reason }, "Webhook activation");
    } else if (result.status === "rejected" && result.invoiceNumber) {
      await rejectPayment(result.invoiceNumber, `${name} reported failure`);
      logger.info({ gateway: name, invoice: result.invoiceNumber }, "Webhook rejection");
    }

    res.status(200).json({ received: true });
  } catch (err) {
    logger.error({ err, gateway: name }, "Webhook processing error");
    res.status(400).json({ error: (err as Error).message });
  }
});

export default router;
