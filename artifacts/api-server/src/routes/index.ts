import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import userRouter from "./user";
import apiKeysRouter from "./apiKeys";
import subscriptionRouter from "./subscription";
import tradingRouter from "./trading";
import webhookRouter from "./webhook";
import logsRouter from "./logs";
import dashboardRouter from "./dashboard";
import adminRouter from "./admin";
import strategiesRouter from "./strategies";
import strategyPerformanceRouter from "./strategyPerformance";
import notificationsRouter from "./notifications";
import billingRouter from "./billing";
import couponsRouter from "./coupons";
import webhooksRouter from "./webhooks";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(userRouter);
router.use(apiKeysRouter);
router.use(subscriptionRouter);
router.use(tradingRouter);
router.use(webhookRouter);
router.use(logsRouter);
router.use(dashboardRouter);
router.use(adminRouter);
router.use(strategiesRouter);
router.use(strategyPerformanceRouter);
router.use(notificationsRouter);
router.use(billingRouter);
router.use(couponsRouter);
router.use(webhooksRouter);

export default router;
