import { PaymentFailedMail } from "../domain/mail";
import { getLogoImgHtml } from "../domain/logo";
import { paymentFailedTemplate } from "../domain/templates";
import { escapeHtml } from "../../utils/html";
import { sendMail } from "./mail";
import type { MailContext } from "./mailLog";
import { paymentFailedSubject, renderPaymentFailedHTML } from "./paymentFailed/redesign";

const reasonRowHtml = (reason: string) => `<tr>
                  <td style="background-color:#141414; border-left:1px solid #2a2a2a; border-right:1px solid #2a2a2a; border-top:1px solid #1e1e1e; padding:16px 24px;">
                    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                      <tr>
                        <td style="vertical-align:middle;">
                          <p style="margin:0; font-size:12px; color:#6b7280;">Motivo</p>
                        </td>
                        <td align="right" style="vertical-align:middle;">
                          <p style="margin:0; font-size:14px; color:#ffffff; font-weight:600;">${reason}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`;

/** El HTML del aviso de cobro rechazado de siempre (UI antigua). */
export function composePaymentFailedHtml(opts: PaymentFailedMail): string {
  const gymName = escapeHtml(opts.gymName ?? "");
  const providerName = escapeHtml(opts.providerName);
  // Con reintento pendiente el socio no tiene que hacer nada todavía, solo
  // asegurarse de que el próximo intento pase.
  const nextStepText = opts.willRetry
    ? `${providerName} volverá a intentar el cobro en los próximos días. Revisa que tu medio de pago esté al día para que no pierdas tu acceso.`
    : `Para mantener tu acceso, revisa tu medio de pago o comunícate con ${gymName || "tu gimnasio"}.`;

  let html = paymentFailedTemplate;
  html = html.replace(
    /\{\{logoImg\}\}/g,
    getLogoImgHtml(opts.logoUrl, opts.gymName),
  );
  html = html.replace(/\{\{gymName\}\}/g, gymName);
  html = html.replace(/\{\{clientName\}\}/g, escapeHtml(opts.clientName));
  html = html.replace(/\{\{planName\}\}/g, escapeHtml(opts.planName));
  html = html.replace(/\{\{amount\}\}/g, escapeHtml(opts.amount));
  html = html.replace(
    /\{\{reasonRow\}\}/g,
    opts.reason ? reasonRowHtml(escapeHtml(opts.reason)) : "",
  );
  html = html.replace(/\{\{nextStepText\}\}/g, nextStepText);
  html = html.replace(/\{\{year\}\}/g, new Date().getFullYear().toString());
  return html;
}

/**
 * El asunto y el HTML del aviso de cobro rechazado. El diseño nuevo sale solo
 * si llega `amountValue`, que el backend manda únicamente a gyms con la UI
 * nueva. Sin él, el aviso y el asunto de siempre.
 */
export function paymentFailedMail(opts: PaymentFailedMail): { subject: string; html: string; redesigned: boolean } {
  if (typeof opts.amountValue === "number" && Number.isFinite(opts.amountValue))
    return { redesigned: true, subject: paymentFailedSubject(opts), html: renderPaymentFailedHTML(opts) };
  return { redesigned: false, subject: opts.subject, html: composePaymentFailedHtml(opts) };
}

export const sendPaymentFailedEmail = async (
  opts: PaymentFailedMail,
  ctx: MailContext,
): Promise<void> => {
  const mail = paymentFailedMail(opts);
  await sendMail(
    {
      to: opts.to,
      subject: mail.subject,
      html: mail.html,
      // El diseño nuevo no lleva el logo del gimnasio: el adjunto quedaría colgando.
      logoUrl: mail.redesigned ? undefined : (opts.logoUrl ?? undefined),
      gymName: opts.gymName ?? undefined,
    },
    {
      log: {
        context: ctx,
        mailType: "payment_failed",
        clientName: opts.clientName,
      },
    },
  );
};
