import type { PaymentLinkMail } from "../../domain/mail";
import { escapeHtml } from "../../../utils/html";
import { formatMoney, gymFormat, type GymFormat } from "../../domain/format";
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
} from "../redesign/layout";

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);
const httpUrl = (v: unknown): string | null =>
  typeof v === "string" && /^https?:\/\//i.test(v.trim()) ? v.trim() : null;
const spanish = (fmt: GymFormat) => (fmt.locale.toLowerCase().startsWith("es") ? fmt.locale : "es");
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "3 meses", "1 año", "2 semanas", "1 día". */
const durationLabel = (days: number): string => {
  const unit = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (days % 365 === 0) return unit(days / 365, "año", "años");
  if (days % 30 === 0) return unit(days / 30, "mes", "meses");
  if (days % 7 === 0) return unit(days / 7, "semana", "semanas");
  return unit(days, "día", "días");
};

/** "Viernes 18 de diciembre" de un instante, en la zona del gimnasio. */
const longDay = (date: Date, fmt: GymFormat): string => {
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(spanish(fmt), { timeZone: fmt.timeZone, ...o }).format(date);
  return capitalize(`${part({ weekday: "long" })} ${part({ day: "numeric" })} de ${part({ month: "long" })}`);
};

const dayKey = (date: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);

/** Un link de Flow dura 30 minutos: si vence hoy, la hora; si no, el día. */
const validUntil = (iso: unknown, now: Date, fmt: GymFormat): string | null => {
  if (typeof iso !== "string") return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  if (dayKey(date, fmt.timeZone) === dayKey(now, fmt.timeZone)) {
    const time = new Intl.DateTimeFormat("es-CL", { timeZone: fmt.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
    return `Hoy hasta las ${time}`;
  }
  return longDay(date, fmt);
};

const isDayKey = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));

const boldName = (name: string) => `<b style="color:${DS.text};font-weight:700">${escapeHtml(name)}</b>`;

const lead = (html: string) =>
  `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">${html}</p>`;
const p = (html: string) =>
  `<p class="p" style="margin:0 0 16px;font-family:${FONT_TEXT};font-size:15.5px;line-height:25px;color:#424856">${html}</p>`;

const monthly = (opts: PaymentLinkMail) => opts.recurrence === "monthly";
const gymOf = (opts: PaymentLinkMail) => (isText(opts.gymName) ? opts.gymName.trim() : "tu gimnasio");

/**
 * Link de pago y solicitud de cobro automático con el diseño del demo
 * (`correos/pagos/link-pago.html` y `solicitud-cobro.html`).
 */
export function renderPaymentLinkHTML(opts: PaymentLinkMail, assets: RedesignAssets = MAIL_ASSETS, now: Date = new Date()): string {
  const fmt = gymFormat(opts);
  const gym = gymOf(opts);
  const plan = isText(opts.planName) ? opts.planName.trim() : null;
  const amount =
    typeof opts.amountValue === "number" && Number.isFinite(opts.amountValue) ? formatMoney(opts.amountValue, fmt) : opts.amount;
  const url = httpUrl(opts.paymentUrl);
  const sender = isText(opts.senderName) ? opts.senderName.trim() : null;
  const recurring = opts.isRecurring;

  let intro: string;
  if (opts.requestedByClient)
    intro = recurring ? "Esta es la solicitud de cobro automático que pediste desde la App DashCore." : "Este es el link que pediste desde la App DashCore.";
  else {
    const who = sender ? `${boldName(sender)}, de ${escapeHtml(gym)},` : escapeHtml(gym);
    intro = recurring ? `${who} te invitó a pagar tu plan con cobro automático.` : `${who} te mandó este link para pagar tu plan.`;
  }

  let content: string;
  let box: string;
  if (recurring) {
    const charge = monthly(opts) && count(opts.billingDay)
      ? `El ${opts.billingDay} de cada mes`
      : isDayKey(opts.nextChargeDate)
        ? `Próximo cobro ${longDay(new Date(`${opts.nextChargeDate}T12:00:00Z`), { ...fmt, timeZone: "UTC" })}`
        : null;
    content =
      lead(`${intro} Registras tu tarjeta una vez y tu plan se paga solo${monthly(opts) ? " el mismo día de cada mes" : ""}.`) +
      p("Si después quieres pausarlo o cancelarlo, lo pides en el gimnasio.");
    const rows: Row[] = [{ label: "Estado", value: "Por aceptar" }];
    if (charge) rows.push({ label: "Se cobra", value: charge });
    if (isText(opts.providerName)) rows.push({ label: "Tarjeta en", value: opts.providerName.trim() });
    box = amountBox(monthly(opts) ? "Cobro mensual" : "Cobro automático", amount, plan ? `Plan ${plan} · ${gym}` : gym, rows);
  } else {
    content = lead(`${intro} Pagas en línea con tarjeta de crédito o débito, y el comprobante te llega a este correo.`);
    const days = count(opts.planDurationDays);
    const detail = plan ? `Plan ${plan}${days ? ` · ${durationLabel(days)}` : ""}` : isText(opts.itemsLabel) ? opts.itemsLabel.trim() : "";
    const address = isText(opts.gymAddress) ? opts.gymAddress.trim() : null;
    const rows: Row[] = [
      { label: "Estado", value: "Pendiente" },
      { label: "Gimnasio", value: address ? `${gym} · ${address}` : gym, wrap: true },
    ];
    const until = validUntil(opts.expiresAt, now, fmt);
    if (until) rows.push({ label: "Link válido hasta", value: until });
    box = amountBox("Por pagar", amount, detail, rows);
  }

  const cta = url
    ? `<p class="acts" style="margin:24px 0 0;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(url)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">${escapeHtml(recurring ? "Registrar mi tarjeta" : `Pagar ${amount}`)}</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`
    : "";

  return renderRedesignMail(
    {
      subject: paymentLinkSubject(opts),
      preheader: recurring
        ? `Registras tu tarjeta una vez y tu plan${plan ? ` ${plan}` : ""} se paga solo${monthly(opts) ? " cada mes" : ""}.`
        : `${plan ? `Tu plan ${plan}` : "Tu compra"} por ${amount}. Pagas en línea con tarjeta de crédito o débito.`,
      greetingName: isText(opts.greetingName) ? opts.greetingName.trim() : "socio",
      titleHtml: recurring
        ? titleHtml(`Activa tu ${monthly(opts) ? "cobro mensual" : "cobro automático"}.`, monthly(opts) ? "cobro mensual" : "cobro automático")
        : plan
          ? titleHtml(`Paga tu plan ${plan}.`, plan)
          : titleHtml("Paga tu compra.", "compra"),
      content: content + box + cta,
      signatureSub: `Pagos de ${gym}`,
      footerNote: recurring
        ? `Te escribimos porque ${gym} te envió una solicitud de cobro automático a este correo.`
        : `Te escribimos porque ${gym} te envió un link de pago a este correo.`,
    },
    assets,
  );
}

function amountBox(label: string, amount: string, detail: string, rows: Row[]): string {
  return dataBox(
    `${heading(label, true)}<div class="spot big" style="font-family:${FONT_TITLE};font-size:38px;line-height:44px;font-weight:400;letter-spacing:-.03em;color:${DS.text};padding-top:4px">${escapeHtml(amount)}</div>
        ${detail ? `<div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3};padding:2px 0 8px">${escapeHtml(detail)}</div>` : ""}
        ${rowsTable(rows)}`,
  );
}

export const paymentLinkSubject = (opts: PaymentLinkMail): string => {
  const name = isText(opts.greetingName) ? `${opts.greetingName.trim()}, ` : "";
  const gym = gymOf(opts);
  const text = opts.isRecurring
    ? `${name}activa tu ${monthly(opts) ? "cobro mensual" : "cobro automático"} en ${gym}! 💳`
    : `${name}aquí está tu link para pagar en ${gym}! 💳`;
  return `¡${text.charAt(0).toUpperCase()}${text.slice(1)}`;
};
