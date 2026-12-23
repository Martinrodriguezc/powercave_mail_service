import type { ClientPasswordResetMail, PasswordResetMail } from "../../domain/mail";
import { getLogoImgHtml } from "../../domain/logo";
import { clientPasswordResetTemplate, passwordResetTemplate } from "../../domain/templates";
import { gymFormat } from "../../domain/format";
import { escapeHtml } from "../../../utils/html";
import {
  DS,
  FONT_TEXT,
  FONT_TITLE,
  MAIL_ASSETS,
  dataBox,
  heading,
  paragraphs,
  renderRedesignMail,
  rowsTable,
  titleHtml,
  type RedesignAssets,
} from "../redesign/layout";

type MailResult = { subject: string; html: string; redesigned: boolean };

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** Cómo se nombra la cuenta en cada caso (demo `correos/cuenta/recuperar-*.html`). */
const PRODUCTS = {
  client: { inAccount: "de tu cuenta en la App DashCore", footer: "en la App DashCore", preheader: "de la App DashCore", signature: "App DashCore" },
  trainer: { inAccount: "de tu cuenta en la App Trainer", footer: "en la App Trainer", preheader: "de la App Trainer", signature: "App Trainer" },
  panel: { inAccount: "de tu cuenta DashCore", footer: "en DashCore", preheader: "de DashCore", signature: "dashcore.cl" },
} as const;
type Product = (typeof PRODUCTS)[keyof typeof PRODUCTS];

const dayKey = (date: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);
const hhmm = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat("es-CL", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);

/** "a las 21:44", o "mañana a las 00:30" si vence pasada la medianoche del gimnasio. */
function expiresText(expiresAt: string | null | undefined, now: Date, timeZone: string): string | null {
  const date = expiresAt ? new Date(expiresAt) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  const when = dayKey(date, timeZone) === dayKey(now, timeZone) ? "a las" : "mañana a las";
  return `${when} ${hhmm(date, timeZone)}`;
}

const minutes = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n) : null);

interface ResetContent {
  greetingName: string;
  to: string;
  product: Product;
  noun: "enlace" | "código";
  lead: string;
  action: string;
  expiresAt?: string | null;
  expiresInMinutes?: number | null;
  timeZone: string;
}

function renderResetHTML(c: ResetContent, assets: RedesignAssets, now: Date): string {
  const lasts = minutes(c.expiresInMinutes);
  const duration = lasts ? `El ${c.noun} dura ${lasts} minutos` : null;
  const expires = expiresText(c.expiresAt, now, c.timeZone);
  const box = dataBox(
    heading("Tu solicitud", true) +
      (expires
        ? `<div style="font-family:${FONT_TITLE};font-size:22px;line-height:28px;font-weight:500;letter-spacing:-.01em;color:${DS.text}">Vence ${escapeHtml(expires)}</div>`
        : "") +
      (duration
        ? `<div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text2};padding:2px 0 6px">${escapeHtml(duration)}</div>`
        : "") +
      rowsTable([
        { label: "Cuenta", value: c.to, wrap: true },
        { label: "Pedida", value: `Hoy a las ${hhmm(now, c.timeZone)}` },
      ]),
    "16px 20px 8px",
  );

  return renderRedesignMail(
    {
      subject: resetSubject(c.greetingName),
      preheader: `Pediste cambiar tu contraseña ${c.product.preheader}.${duration ? ` ${duration}.` : ""}`,
      greetingName: c.greetingName,
      titleHtml: titleHtml("Crea una contraseña nueva.", "nueva"),
      content:
        paragraphs(
          `${c.lead}\nSi no fuiste tú, no hagas nada: tu contraseña sigue igual y nadie puede cambiarla sin este ${c.noun}.`,
          false,
        ) +
        // El botón va bajo la caja, como el demo; el código va antes: es lo que hay que copiar.
        (c.noun === "enlace" ? box + c.action : c.action + box),
      signatureSub: c.product.signature,
      footerNote: `Te escribimos porque alguien pidió cambiar la contraseña de esta cuenta ${c.product.footer}.`,
    },
    assets,
  );
}

const resetSubject = (greetingName: string) => `¡${greetingName}, crea tu contraseña nueva! 🔑`;

const button = (href: string) =>
  `<p class="acts" style="margin:8px 0 24px;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(href)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">Crear contraseña nueva</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`;

const codeBox = (otp: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F5F7" style="background:#F4F5F7;border-radius:16px;margin:4px 0 8px"><tr><td align="center" style="padding:18px 12px;font-family:${FONT_TITLE};font-size:34px;line-height:40px;font-weight:700;letter-spacing:10px;color:${DS.text}">${escapeHtml(otp)}</td></tr></table>` +
  `<p class="p" style="margin:0 0 22px;font-family:${FONT_TEXT};font-size:13.5px;line-height:20px;color:${DS.text2};text-align:center">Escríbelo en la App DashCore, en la pantalla para recuperar tu contraseña.</p>`;

function legacyResetHtml(opts: PasswordResetMail): string {
  return passwordResetTemplate
    .replace(/\{\{logoImg\}\}/g, getLogoImgHtml(opts.logoUrl, opts.gymName))
    .replace(/\{\{resetLink\}\}/g, opts.resetLink)
    .replace(/\{\{year\}\}/g, new Date().getFullYear().toString())
    .replace(/\{\{gymName\}\}/g, opts.gymName ?? "");
}

function legacyClientResetHtml(opts: ClientPasswordResetMail): string {
  return clientPasswordResetTemplate
    .replace(/\{\{logoImg\}\}/g, getLogoImgHtml(opts.logoUrl, opts.gymName))
    .replace(/\{\{gymName\}\}/g, opts.gymName ?? "")
    .replace(/\{\{otp\}\}/g, opts.otp)
    .replace(/\{\{year\}\}/g, new Date().getFullYear().toString());
}

/**
 * Recuperación con enlace (entrenador o equipo). El diseño nuevo sale solo si
 * llega `greetingName`; sin él, la plantilla y el asunto de siempre.
 */
export function passwordResetMail(opts: PasswordResetMail, assets: RedesignAssets = MAIL_ASSETS, now = new Date()): MailResult {
  if (!isText(opts.greetingName)) return { redesigned: false, subject: opts.subject, html: legacyResetHtml(opts) };
  const name = opts.greetingName.trim();
  const product = opts.product === "trainer" ? PRODUCTS.trainer : PRODUCTS.panel;
  return {
    redesigned: true,
    subject: resetSubject(name),
    html: renderResetHTML(
      {
        greetingName: name,
        to: opts.to,
        product,
        noun: "enlace",
        lead: `Pediste cambiar la contraseña ${product.inAccount}. Entra al enlace y elige una nueva antes de que venza.`,
        action: button(opts.resetLink),
        expiresAt: opts.expiresAt,
        expiresInMinutes: opts.expiresInMinutes,
        timeZone: gymFormat(opts).timeZone,
      },
      assets,
      now,
    ),
  };
}

/** Recuperación del socio: la App pide un código, así que va el código y no un botón. */
export function clientPasswordResetMail(
  opts: ClientPasswordResetMail,
  assets: RedesignAssets = MAIL_ASSETS,
  now = new Date(),
): MailResult {
  if (!isText(opts.greetingName)) return { redesigned: false, subject: opts.subject, html: legacyClientResetHtml(opts) };
  const name = opts.greetingName.trim();
  return {
    redesigned: true,
    subject: resetSubject(name),
    html: renderResetHTML(
      {
        greetingName: name,
        to: opts.to,
        product: PRODUCTS.client,
        noun: "código",
        lead: `Pediste cambiar la contraseña ${PRODUCTS.client.inAccount}. Usa este código para elegir una nueva antes de que venza.`,
        action: codeBox(opts.otp),
        expiresAt: opts.expiresAt,
        expiresInMinutes: opts.expiresInMinutes,
        timeZone: gymFormat(opts).timeZone,
      },
      assets,
      now,
    ),
  };
}
