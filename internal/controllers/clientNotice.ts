import { Router } from "express";
import { AuthenticatedRequest, requireAuth } from "../middleware.ts/auth";
import { requireMailServiceAccess } from "../middleware.ts/mail";
import { requireApiKey } from "../middleware.ts/apiKeyAuth";
import { resolveMailContext } from "../service/mailLog";
import { createServiceLogger } from "../../utils/logger";
import {
  CLIENT_NOTICE_KINDS,
  renderClientNoticePreview,
  sendClientNotices,
  validateClientNoticeRequest,
  type ClientNoticeKind,
  type ClientNoticeRequest,
} from "../service/clientNotice/clientNotice";

const router = Router();
const logger = createServiceLogger("clientNotice");

// Avisos a clientes de la UI nueva (por vencer, vencida, te extrañamos), ya personalizados por el backend.
router.post("/send_client_notice", requireApiKey, async (req, res) => {
  const problem = validateClientNoticeRequest(req.body);
  if (problem) return res.status(400).json({ success: false, message: problem });
  const ctx = resolveMailContext(req.body, "client_notice_backend");
  try {
    const result = await sendClientNotices(req.body as ClientNoticeRequest, ctx);
    return res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    logger.error("Error sending client notices", error);
    return res.status(502).json({ success: false, message: "Error sending client notices", error: error?.message });
  }
});

// Topes del backend (PATCH /v1/gym/client-mails): la vista previa no acepta más.
const PREVIEW_LIMITS = { subject: 150, title: 120, body: 2000 } as const;

/**
 * Vista previa de un aviso para el editor de Configuración: la misma plantilla
 * del envío con datos de ejemplo. No envía nada. El gimnasio sale del token.
 */
router.post("/preview/client_notice", requireAuth, requireMailServiceAccess, (req: AuthenticatedRequest, res) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  if (!CLIENT_NOTICE_KINDS.includes(b.kind as ClientNoticeKind))
    return res.status(400).json({ message: `kind must be one of: ${CLIENT_NOTICE_KINDS.join(", ")}` });
  for (const field of ["subject", "title", "body"] as const) {
    const value = b[field];
    if (typeof value !== "string" || value.trim() === "") return res.status(400).json({ message: `${field} is required` });
    if (value.length > PREVIEW_LIMITS[field])
      return res.status(400).json({ message: `${field} must be at most ${PREVIEW_LIMITS[field]} characters` });
  }
  if (b.logoUrl != null && (typeof b.logoUrl !== "string" || !/^https?:\/\//i.test(b.logoUrl)))
    return res.status(400).json({ message: "logoUrl must be an http(s) URL" });
  return res.status(200).json(
    renderClientNoticePreview({
      kind: b.kind as ClientNoticeKind,
      subject: b.subject as string,
      title: b.title as string,
      body: b.body as string,
      gymName: req.user?.gymName || "Tu gimnasio",
      logoUrl: (b.logoUrl as string | undefined) ?? null,
    }),
  );
});

export default router;
