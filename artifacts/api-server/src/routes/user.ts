import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { UpdateUserProfileBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.put("/user/profile", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const parsed = UpdateUserProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", message: parsed.error.message });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set(parsed.data)
    .where(eq(usersTable.id, userId))
    .returning();

  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    isSubscribed: user.isSubscribed,
    tradingEnabled: user.tradingEnabled,
    selectedAlgorithm: user.selectedAlgorithm,
    createdAt: user.createdAt,
  });
});

export default router;
