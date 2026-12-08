import { Router } from "express";
import { sendDailyAdminReportMail } from "../service/admin/admin_service";
import { sendDailySalesReportMail } from "../service/sales/sales_service";
import {
  renderDailySummaryPreview,
  sendDailySummaryMail,
  validateDailySummary,
} from "../service/dailySummary/dailySummary";
import { AuthenticatedRequest, requireAuth } from "../middleware.ts/auth";
import { requireMailServiceAccess } from "../middleware.ts/mail";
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

// Topes del backend (PATCH /v1/gym/daily-summary): la vista previa no acepta más.
const PREVIEW_LIMITS = { subject: 150, title: 120, body: 2000 } as const;

/**
 * Vista previa del Resumen diario para el editor de Configuración: la misma
 * plantilla del envío, con datos de ejemplo. No envía nada. El nombre del
 * gimnasio sale del token; el logo, del body (solo http/https).
 */
router.post(
  "/preview/daily_summary",
  requireAuth,
  requireMailServiceAccess,
  (req: AuthenticatedRequest, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    for (const field of ["subject", "title", "body"] as const) {
      const value = b[field];
      if (typeof value !== "string" || value.trim() === "")
        return res.status(400).json({ message: `${field} is required` });
      if (value.length > PREVIEW_LIMITS[field])
        return res.status(400).json({
          message: `${field} must be at most ${PREVIEW_LIMITS[field]} characters`,
        });
    }
    if (b.logoUrl != null && (typeof b.logoUrl !== "string" || !/^https?:\/\//i.test(b.logoUrl)))
      return res.status(400).json({ message: "logoUrl must be an http(s) URL" });
    const preview = renderDailySummaryPreview({
      subject: b.subject as string,
      title: b.title as string,
      body: b.body as string,
      gymName: req.user?.gymName || "Tu gimnasio",
      logoUrl: (b.logoUrl as string | undefined) ?? null,
    });
    return res.status(200).json(preview);
  },
);

export default router;
