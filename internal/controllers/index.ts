import { Router } from "express";
import credentialsRouter from "./credentials";
import campaignRouter from "./campaign";
import remindersRouter from "./reminders";
import reportsRouter from "./reports";
import tenantRouter from "./tenant";
import usageRouter from "./usage";
import paymentLinkRouter from "./paymentLink";
import paymentFailedRouter from "./paymentFailed";
import welcomeRouter from "./welcome";
import trainerAccountRouter from "./trainerAccount";
import lowStockAlertRouter from "./lowStockAlert";
import testRouter from "./test";
import appReleaseRouter from "./appRelease";
import inactivityReminderRouter from "./inactivityReminder";
import guestTrialRouter from "./guestTrial";
import clientNoticeRouter from "./clientNotice";

const router = Router();

router.use(remindersRouter);
router.use(campaignRouter);
router.use(reportsRouter);
router.use(clientNoticeRouter);
router.use(credentialsRouter);
router.use(tenantRouter);
router.use(usageRouter);
router.use(paymentLinkRouter);
router.use(paymentFailedRouter);
router.use(welcomeRouter);
router.use(trainerAccountRouter);
router.use(lowStockAlertRouter);
router.use(appReleaseRouter);
router.use(inactivityReminderRouter);
router.use(guestTrialRouter);
router.use(testRouter);

export default router;
