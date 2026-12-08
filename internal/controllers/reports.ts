import { Router } from "express";
import { sendDailyAdminReportMail } from "../service/admin/admin_service";
import { sendDailySalesReportMail } from "../service/sales/sales_service";
import { sendDailySummaryMail, validateDailySummary } from "../service/dailySummary/dailySummary";
import { requireApiKey } from "../middleware.ts/apiKeyAuth";
import { respondIfDailyLimitReached } from "./limitResponse";
import { resolveMailContext } from "../service/mailLog";
import { createServiceLogger } from "../../utils/logger";

const router = Router();
const logger = createServiceLogger('reports');

router.post("/send_daily_admin_report", requireApiKey, async (req, res) => {
    const mailData = req.body;
    const ctx = resolveMailContext(mailData, 'daily_admin_report_backend');

    try {
        await sendDailyAdminReportMail(mailData, ctx);
        res.status(200).json({ message: "Daily admin report sent successfully" });
    } catch (error: any) {
      if (respondIfDailyLimitReached(res, error)) return;

        logger.error('Error sending daily admin report', error);
        res.status(500).json({ message: "Error sending daily admin report", error: error?.message });
    }
});

router.post("/send_daily_sales_report", requireApiKey, async (req, res) => {
    const mailData = req.body;
    const ctx = resolveMailContext(mailData, 'sales_registry_backend');

    try {
        await sendDailySalesReportMail(mailData, ctx);
        res.status(200).json({ message: "Daily sales report sent successfully" });
    } catch (error: any) {
      if (respondIfDailyLimitReached(res, error)) return;

        logger.error('Error sending daily sales report', error);
        res.status(500).json({ message: "Error sending daily sales report", error: error?.message });
    }
});

router.post("/send_daily_summary", requireApiKey, async (req, res) => {
    const problem = validateDailySummary(req.body);
    if (problem) {
        res.status(400).json({ success: false, message: problem });
        return;
    }
    const ctx = resolveMailContext(req.body, 'daily_summary_backend');

    try {
        await sendDailySummaryMail(req.body, ctx);
        res.status(200).json({ success: true });
    } catch (error: any) {
        if (respondIfDailyLimitReached(res, error)) return;

        logger.error('Error sending daily summary', error);
        res.status(502).json({ success: false, message: "Error sending daily summary", error: error?.message });
    }
});

export default router;
