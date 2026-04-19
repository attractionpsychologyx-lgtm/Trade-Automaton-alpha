import { Router, type IRouter } from "express";
import { requireAuth } from "../middlewares/auth";
import { addConnection, removeConnection } from "../lib/notificationService";

const router: IRouter = Router();

router.get("/notifications/stream", requireAuth, (req, res): void => {
  const userId = req.session.userId!;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  res.write(": connected\n\n");

  addConnection(userId, res);

  const keepAlive = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(keepAlive);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(keepAlive);
    removeConnection(userId, res);
  });
});

export default router;
