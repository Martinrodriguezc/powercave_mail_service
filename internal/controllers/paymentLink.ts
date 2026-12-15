import { Router } from "express";
import { sendPaymentLinkEmail } from "../service";
import { requireApiKey } from "../middleware.ts/apiKeyAuth";
import { respondIfDailyLimitReached } from "./limitResponse";
import { resolveMailContext } from "../service/mailLog";
import { createServiceLogger } from "../../utils/logger";

const router = Router();
const logger = createServiceLogger("paymentLink");

router.post("/send_payment_link", requireApiKey, async (req, res) => {
  const {
    to,
    clientName,
    paymentUrl,
    amount,
    description,
    providerName,
    providerLogoUrl,
    gymName,
    logoUrl,
    isRecurring,
  } = req.body;
  // Datos del diseño nuevo: el backend los manda solo a gyms con la UI nueva.
  const b = req.body ?? {};
  const redesign = {
    greetingName: b.greetingName ?? null,
    senderName: b.senderName ?? null,
    requestedByClient: b.requestedByClient ?? null,
    planName: b.planName ?? null,
    planDurationDays: b.planDurationDays ?? null,
    itemsLabel: b.itemsLabel ?? null,
    amountValue: b.amountValue ?? null,
    gymAddress: b.gymAddress ?? null,
    expiresAt: b.expiresAt ?? null,
    recurrence: b.recurrence ?? null,
    billingDay: b.billingDay ?? null,
    nextChargeDate: b.nextChargeDate ?? null,
    currency: b.currency ?? null,
    locale: b.locale ?? null,
    gymTimezone: b.gymTimezone ?? null,
  };

  if (
    !to ||
    !clientName ||
    !paymentUrl ||
    !amount ||
    !description ||
    !providerName ||
    !providerLogoUrl
  ) {
    return res.status(400).json({
      message:
        "Missing required fields: to, clientName, paymentUrl, amount, description, providerName, providerLogoUrl",
    });
  }

  try {
    const subject = `Link de pago${gymName ? ` | ${gymName}` : ""}`;
    await sendPaymentLinkEmail({
      to,
      subject,
      clientName,
      paymentUrl,
      amount,
      description,
      providerName,
      providerLogoUrl,
      gymName: gymName ?? null,
      logoUrl: logoUrl ?? null,
      isRecurring: isRecurring ?? false,
      ...redesign,
    }, resolveMailContext(req.body));

    logger.success("Payment link email sent", {
      email: to,
      isRecurring: isRecurring ?? false,
    });
    res.status(200).json({ message: "Payment link email sent successfully" });
  } catch (error: unknown) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending payment link email", error, { email: to });
    const message = error instanceof Error ? error.message : String(error);
    res.status(500).json({
      message: "Error sending payment link email",
      error: message,
    });
  }
});

export default router;
