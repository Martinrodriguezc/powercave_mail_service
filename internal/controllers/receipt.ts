import { Router } from "express";
import { AuthenticatedRequest, requireAuth } from "../middleware.ts/auth";
import { requireMailServiceAccess } from "../middleware.ts/mail";
import { requireApiKey } from "../middleware.ts/apiKeyAuth";
import { respondIfDailyLimitReached } from "./limitResponse";
import { resolveMailContext } from "../service/mailLog";
import { createServiceLogger } from "../../utils/logger";
import {
  renderReceiptPreview,
  sendReceiptEmail,
  validateReceipt,
  type ReceiptMail,
} from "../service/receipt/receipt";

const router = Router();
const logger = createServiceLogger("receipt");

// Comprobante de un pago, ya armado por el backend (solo gyms con la UI nueva).
router.post("/send_receipt", requireApiKey, async (req, res) => {
  const problem = validateReceipt(req.body);
  if (problem) return res.status(400).json({ success: false, message: problem });
  try {
    await sendReceiptEmail(req.body as ReceiptMail, resolveMailContext(req.body, "receipt_backend"));
    return res.status(200).json({ success: true });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;
    logger.error("Error sending receipt", error);
    return res.status(502).json({ success: false, message: "Error sending receipt", error: error?.message });
  }
});

/** Vista previa del comprobante para Configuración, con un ejemplo mixto. No envía nada. */
router.post("/preview/receipt", requireAuth, requireMailServiceAccess, (req: AuthenticatedRequest, res) => {
  return res.status(200).json(renderReceiptPreview(req.user?.gymName || "Tu gimnasio"));
});

export default router;
