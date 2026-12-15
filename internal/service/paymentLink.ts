import { PaymentLinkMail } from "../domain/mail";
import { getLogoImgHtml } from "../domain/logo";
import { paymentLinkTemplate } from "../domain/templates";
import { sendMail } from "./mail";
import type { MailContext } from "./mailLog";
import { paymentLinkSubject, renderPaymentLinkHTML } from "./paymentLink/redesign";

const EXPIRATION_NOTE_HTML = `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 20px;">
                <tr>
                  <td style="background-color:#1c1608; border:1px solid rgba(245,179,5,0.35); border-radius:8px; padding:14px 20px; text-align:center;">
                    <p style="margin:0; font-size:13px; color:#f5b305;">Este link expira en 48 horas.</p>
                  </td>
                </tr>
              </table>`;

/** El HTML del link de pago de siempre (UI antigua). */
export function composePaymentLinkHtml(opts: PaymentLinkMail): string {
  let html = paymentLinkTemplate;

  const ctaText = opts.isRecurring
    ? "Activar cobro recurrente"
    : "Realizar pago";
  const bodyText = opts.isRecurring
    ? "Se ha generado un link para activar tu cobro recurrente. Revisa el detalle a continuacion y haz clic en el boton para autorizar el cargo automatico de forma segura."
    : "Se ha generado un link de pago a tu nombre. Revisa el detalle a continuacion y haz clic en el boton para completar el pago de forma segura.";
  const expirationNote = opts.isRecurring ? "" : EXPIRATION_NOTE_HTML;

  html = html.replace(
    /\{\{logoImg\}\}/g,
    getLogoImgHtml(opts.logoUrl, opts.gymName),
  );
  html = html.replace(/\{\{gymName\}\}/g, opts.gymName ?? "");
  html = html.replace(/\{\{clientName\}\}/g, opts.clientName);
  html = html.replace(/\{\{bodyText\}\}/g, bodyText);
  html = html.replace(/\{\{description\}\}/g, opts.description);
  html = html.replace(/\{\{amount\}\}/g, opts.amount);
  html = html.replace(/\{\{providerLogoUrl\}\}/g, opts.providerLogoUrl);
  html = html.replace(/\{\{providerName\}\}/g, opts.providerName);
  html = html.replace(/\{\{paymentUrl\}\}/g, opts.paymentUrl);
  html = html.replace(/\{\{ctaText\}\}/g, ctaText);
  html = html.replace(/\{\{expirationNote\}\}/g, expirationNote);
  html = html.replace(/\{\{year\}\}/g, new Date().getFullYear().toString());
  return html;
}

/**
 * El asunto y el HTML del link de pago o la solicitud de cobro. El diseño nuevo
 * sale solo si llega `amountValue`, que el backend manda únicamente a gyms con
 * la UI nueva. Sin él, el correo y el asunto de siempre.
 */
export function paymentLinkMail(opts: PaymentLinkMail): { subject: string; html: string; redesigned: boolean } {
  if (typeof opts.amountValue === "number" && Number.isFinite(opts.amountValue))
    return { redesigned: true, subject: paymentLinkSubject(opts), html: renderPaymentLinkHTML(opts) };
  return { redesigned: false, subject: opts.subject, html: composePaymentLinkHtml(opts) };
}

export const sendPaymentLinkEmail = async (
  opts: PaymentLinkMail,
  ctx: MailContext,
): Promise<void> => {
  const mail = paymentLinkMail(opts);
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
        mailType: "payment_link",
        clientName: opts.clientName,
      },
    },
  );
};
