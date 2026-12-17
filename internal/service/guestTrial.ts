import {
  GuestTrialCancelReason,
  GuestTrialCancelledMail,
  GuestTrialConfirmationMail,
} from "../domain/mail";
import { getLogoImgHtml } from "../domain/logo";
import {
  guestTrialCancelledTemplate,
  guestTrialConfirmationTemplate,
} from "../domain/templates";
import { escapeHtml } from "../../utils/html";
import { sendMail } from "./mail";
import {
  DS,
  FONT_TEXT,
  FONT_TITLE,
  MAIL_ASSETS,
  dataBox,
  heading,
  renderRedesignMail,
  rowsTable,
  titleHtml,
  type RedesignAssets,
  type Row,
} from "./redesign/layout";
import type { MailContext } from "./mailLog";

// Reemplazo con función y no con string: un `$&` o `$'` en el nombre del
// invitado se interpretaría como patrón de reemplazo de String.replace.
const fillTemplate = (template: string, values: Record<string, string>) =>
  template.replace(/\{\{(\w+)\}\}/g, (token, key: string) =>
    key in values ? values[key] : token,
  );

const addressRowHtml = (address: string) => `<tr>
                        <td style="padding:16px 24px; border-top:1px solid #1e1e1e;">
                          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                            <tr>
                              <td style="vertical-align:middle;">
                                <p style="margin:0; font-size:12px; color:#6b7280;">Dirección</p>
                              </td>
                              <td align="right" style="vertical-align:middle;">
                                <p style="margin:0; font-size:14px; color:#ffffff; font-weight:600;">${address}</p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
`;

const classValues = (opts: GuestTrialConfirmationMail | GuestTrialCancelledMail) => {
  const gymName = escapeHtml(opts.gymName ?? "");
  return {
    logoImg: getLogoImgHtml(opts.logoUrl, opts.gymName),
    gymName,
    gymLabel: gymName || "tu gimnasio",
    guestName: escapeHtml(opts.guestName),
    className: escapeHtml(opts.className),
    classDate: escapeHtml(opts.classDate),
    classTime: escapeHtml(opts.classTime),
    year: new Date().getFullYear().toString(),
  };
};

const cancelReasonText = (reason: GuestTrialCancelReason, gymName: string) => {
  const actor = gymName || "El gimnasio";
  return reason === "CLASS_CANCELLED"
    ? `${actor} canceló la clase que tenías reservada como clase de prueba.`
    : `${actor} canceló tu reserva para la clase de prueba.`;
};

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function composeLegacyConfirmationHtml(opts: GuestTrialConfirmationMail): string {
  return fillTemplate(guestTrialConfirmationTemplate, {
    ...classValues(opts),
    addressRow: opts.gymAddress ? addressRowHtml(escapeHtml(opts.gymAddress)) : "",
    cancelUrl: escapeHtml(opts.cancelUrl),
  });
}

/**
 * Confirmación con el diseño del demo (`correos/avisos/clase-prueba.html`).
 * Sin "Cambiar la clase": hoy el invitado solo puede cancelar.
 */
function renderConfirmationHTML(opts: GuestTrialConfirmationMail, changesUntil: string, assets: RedesignAssets): string {
  const gym = isText(opts.gymName) ? opts.gymName.trim() : "tu gimnasio";
  const time = isText(opts.classEndTime) ? `${opts.classTime} a ${opts.classEndTime.trim()}` : opts.classTime;
  const rows: Row[] = [{ label: "Clase", value: opts.className, wrap: true }];
  if (isText(opts.trainerName)) rows.push({ label: "Entrenador", value: opts.trainerName.trim(), wrap: true });
  if (isText(opts.gymAddress)) rows.push({ label: "Dónde", value: opts.gymAddress.trim(), wrap: true });
  rows.push({ label: "Cancelar hasta", value: capitalize(changesUntil), wrap: true });

  const lead = `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">Tu reserva en ${escapeHtml(gym)} quedó confirmada. Si no puedes ir, cancélala desde aquí antes del plazo.</p>`;
  const box = dataBox(
    `${heading("Tu clase", true)}<div class="spot" style="font-family:${FONT_TITLE};font-size:27px;line-height:33px;font-weight:400;letter-spacing:-.02em;color:${DS.text};padding-top:4px">${escapeHtml(capitalize(opts.classDate))}</div>
        <div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3};padding:4px 0 10px">${escapeHtml(time)}</div>
        ${rowsTable(rows)}`,
    "16px 20px 8px",
  );
  const cta = `<p class="acts" style="margin:24px 0 0;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(opts.cancelUrl)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">Cancelar la reserva</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`;

  return renderRedesignMail(
    {
      subject: confirmationSubject(opts.guestName, gym),
      preheader: `${opts.className} el ${opts.classDate} a las ${opts.classTime}. Puedes cancelarla hasta el ${changesUntil}.`,
      greetingName: opts.guestName,
      titleHtml: titleHtml("¡Te esperamos en tu clase de prueba!", "clase de prueba"),
      content: lead + box + cta,
      signatureSub: `Reservas de ${gym}`,
      footerNote: `Te escribimos porque reservaste una clase de prueba en ${gym} con este correo.`,
    },
    assets,
  );
}

const confirmationSubject = (guestName: string, gym: string) =>
  `¡Listo, ${guestName.trim()}! Tu clase de prueba en ${gym} está reservada 🎉`;

/**
 * El diseño nuevo sale solo si llega `changesUntil`, que el backend manda
 * únicamente a gyms con la UI nueva. Sin él, la plantilla y el asunto de siempre.
 */
export function guestTrialConfirmationMail(
  opts: GuestTrialConfirmationMail,
  assets: RedesignAssets = MAIL_ASSETS,
): { subject: string; html: string; redesigned: boolean } {
  if (isText(opts.changesUntil)) {
    const html = renderConfirmationHTML(opts, opts.changesUntil.trim(), assets);
    const gym = isText(opts.gymName) ? opts.gymName.trim() : "tu gimnasio";
    return { redesigned: true, subject: confirmationSubject(opts.guestName, gym), html };
  }
  return { redesigned: false, subject: opts.subject, html: composeLegacyConfirmationHtml(opts) };
}

export const sendGuestTrialConfirmationEmail = async (
  opts: GuestTrialConfirmationMail,
  ctx: MailContext,
): Promise<void> => {
  const mail = guestTrialConfirmationMail(opts);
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
        mailType: "guest_trial_confirmation",
        clientName: opts.guestName,
      },
    },
  );
};

export const sendGuestTrialCancelledEmail = async (
  opts: GuestTrialCancelledMail,
  ctx: MailContext,
): Promise<void> => {
  const values = classValues(opts);
  const html = fillTemplate(guestTrialCancelledTemplate, {
    ...values,
    reasonText: cancelReasonText(opts.reason, values.gymName),
  });

  await sendMail(
    {
      to: opts.to,
      subject: opts.subject,
      html,
      logoUrl: opts.logoUrl ?? undefined,
      gymName: opts.gymName ?? undefined,
    },
    {
      log: {
        context: ctx,
        mailType: "guest_trial_cancelled",
        clientName: opts.guestName,
      },
    },
  );
};
