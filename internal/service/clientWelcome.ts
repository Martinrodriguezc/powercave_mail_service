import { ClientWelcomeMail } from "../domain/mail";
import { gymFormat } from "../domain/format";
import { escapeHtml } from "../../utils/html";
import { sendMail } from "./mail";
import type { MailContext } from "./mailLog";
import {
  DS,
  FONT_TEXT,
  MAIL_ASSETS,
  dataBox,
  heading,
  renderRedesignMail,
  rowsTable,
  titleHtml,
  type RedesignAssets,
  type Row,
} from "./redesign/layout";

/**
 * Bienvenida al socio que activó la App DashCore, con el diseño del demo
 * (`correos/bienvenida/cliente.html`) y sin botón: la app no tiene un enlace
 * que abrirla desde el correo. Solo gyms con la UI nueva.
 */

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

const isDay = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  return new Date(`${v}T12:00:00Z`).toISOString().startsWith(v);
};

/** "18 de enero", día local que manda el backend. */
const dayMonth = (iso: string, locale: string): string => {
  const date = new Date(`${iso}T12:00:00Z`);
  const month = new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long" }).format(date);
  return `${date.getUTCDate()} de ${month}`;
};

const bold = (text: string) => `<b style="color:${DS.text};font-weight:700">${escapeHtml(text)}</b>`;

export const clientWelcomeSubject = (opts: ClientWelcomeMail): string => {
  const gym = opts.gymName.trim();
  return isText(opts.greetingName)
    ? `¡${opts.greetingName.trim()}, ${gym} ya está en tu App DashCore! 🔥`
    : `¡${gym} ya está en tu App DashCore! 🔥`;
};

export function composeClientWelcomeHtml(opts: ClientWelcomeMail, assets: RedesignAssets = MAIL_ASSETS): string {
  const gym = opts.gymName.trim();
  const fmt = gymFormat(opts);
  const locale = fmt.locale.toLowerCase().startsWith("es") ? fmt.locale : "es";

  const lead = `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">Usaste el código de ${bold(gym)}, así que tu cuenta ya está conectada al gimnasio. Desde la App DashCore ${bold("reservas tus clases")}, revisas tu plan, ${bold("entras al gimnasio con tu QR")} ¡y mucho más!</p>`;
  const renew = opts.payInApp
    ? `<p class="p" style="margin:0 0 16px;font-family:${FONT_TEXT};font-size:15.5px;line-height:25px;color:#424856">Cuando quieras renovar tu plan, lo pagas desde la misma app.</p>`
    : "";

  const rows: Row[] = [{ label: "Gimnasio", value: gym, wrap: true }];
  if (isText(opts.planName)) rows.push({ label: "Plan", value: opts.planName.trim(), wrap: true });
  if (isDay(opts.endDate)) rows.push({ label: "Vence", value: dayMonth(opts.endDate, locale) });
  const box = `<div style="height:8px;line-height:8px">&nbsp;</div>${dataBox(`${heading("Tu cuenta", true)}${rowsTable(rows)}`, "16px 20px 8px")}`;

  return renderRedesignMail(
    {
      subject: clientWelcomeSubject(opts),
      preheader: "Tu cuenta quedó vinculada al gimnasio. Reserva tus clases, revisa tu plan y entra con tu QR.",
      greetingName: isText(opts.greetingName) ? opts.greetingName.trim() : "socio",
      titleHtml: titleHtml(`Tu App DashCore ya está vinculada a ${gym}.`, gym),
      content: lead + renew + box,
      signatureSub: "App DashCore",
      footerNote: `Te escribimos porque vinculaste tu cuenta de la App DashCore a ${gym}.`,
    },
    assets,
  );
}

export const sendClientWelcomeEmail = async (opts: ClientWelcomeMail, ctx: MailContext): Promise<void> => {
  await sendMail(
    { to: opts.to, subject: clientWelcomeSubject(opts), html: composeClientWelcomeHtml(opts) },
    { log: { context: ctx, mailType: "client_welcome", clientName: opts.greetingName ?? null } },
  );
};
