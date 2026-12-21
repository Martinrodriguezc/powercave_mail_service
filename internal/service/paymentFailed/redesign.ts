import type { PaymentFailedMail } from "../../domain/mail";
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
const spanish = (fmt: GymFormat) => (fmt.locale.toLowerCase().startsWith("es") ? fmt.locale : "es");
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dayKey = (date: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);

/** "Viernes 18 de diciembre" en la zona indicada. */
const longDay = (date: Date, locale: string, timeZone: string): string => {
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone, ...o }).format(date);
  return capitalize(`${part({ weekday: "long" })} ${part({ day: "numeric" })} de ${part({ month: "long" })}`);
};

/** "Hoy a las 06:00" si el intento fue hoy en el gimnasio; si no, el día. */
const attempt = (iso: unknown, now: Date, fmt: GymFormat): string | null => {
  if (typeof iso !== "string") return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  if (dayKey(date, fmt.timeZone) !== dayKey(now, fmt.timeZone)) return longDay(date, spanish(fmt), fmt.timeZone);
  const time = new Intl.DateTimeFormat("es-CL", { timeZone: fmt.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  return `Hoy a las ${time}`;
};

/** "Hoy", o "El domingo 13 de diciembre" si el intento fue otro día. */
const attemptDay = (iso: unknown, now: Date, fmt: GymFormat): string => {
  const date = typeof iso === "string" ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime()) || dayKey(date, fmt.timeZone) === dayKey(now, fmt.timeZone)) return "Hoy";
  return `El ${longDay(date, spanish(fmt), fmt.timeZone).toLowerCase()}`;
};

const isDayKey = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));

const lead = (text: string) =>
  `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">${escapeHtml(text)}</p>`;
const p = (text: string) =>
  `<p class="p" style="margin:0 0 16px;font-family:${FONT_TEXT};font-size:15.5px;line-height:25px;color:#424856">${escapeHtml(text)}</p>`;

/** Solo un link https: es un href que viene de afuera. */
const payUrlOf = (opts: PaymentFailedMail): string | null =>
  isText(opts.payUrl) && opts.payUrl.trim().startsWith("https://") ? opts.payUrl.trim() : null;

const payButton = (url: string, amount: string) =>
  `<p class="acts" style="margin:24px 0 0;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(url)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">Pagar ${escapeHtml(amount)}</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`;

const gymOf = (opts: PaymentFailedMail) => (isText(opts.gymName) ? opts.gymName.trim() : "tu gimnasio");

/**
 * Aviso de cobro automático rechazado con el diseño del demo
 * (`correos/pagos/cobro-fallido.html`). El botón de pagar sale solo con el link
 * de la cuota. El texto dice qué hacer según si la pasarela lo volverá a
 * intentar y si hay link.
 */
export function renderPaymentFailedHTML(opts: PaymentFailedMail, assets: RedesignAssets = MAIL_ASSETS, now: Date = new Date()): string {
  const fmt = gymFormat(opts);
  const gym = gymOf(opts);
  const plan = isText(opts.planName) ? opts.planName.trim() : null;
  const amount =
    typeof opts.amountValue === "number" && Number.isFinite(opts.amountValue) ? formatMoney(opts.amountValue, fmt) : opts.amount;
  const provider = isText(opts.providerName) ? opts.providerName.trim() : "La pasarela";
  const payUrl = payUrlOf(opts);

  // El rechazo puede venir del banco o de la pasarela: el texto no culpa a ninguno.
  const intro = `${attemptDay(opts.chargedAt, now, fmt)} intentamos cobrar tu plan de ${gym} y el cobro fue rechazado.`;
  const content = payUrl
    ? opts.willRetry
      ? lead(`${intro} ${provider} lo volverá a intentar en los próximos días. Si prefieres no esperar, págalo ahora desde este link.`)
      : lead(`${intro} Págalo desde este link para seguir entrenando sin cortes.`)
    : opts.willRetry
      ? lead(`${intro} ${provider} lo volverá a intentar en los próximos días: revisa que tu tarjeta tenga cupo y esté vigente.`) +
        p("Si prefieres, puedes pagar tu plan directamente en el gimnasio.")
      : lead(`${intro} Para seguir entrenando sin cortes, paga tu plan en el gimnasio o pide un nuevo link de pago.`);

  const rows: Row[] = [{ label: "Estado", value: "Rechazado", valueColor: DS.bad }];
  if (isText(opts.reason)) rows.push({ label: "Motivo", value: opts.reason.trim(), wrap: true });
  const tried = attempt(opts.chargedAt, now, fmt);
  if (tried) rows.push({ label: "Intento", value: tried });
  if (isDayKey(opts.planEndDate)) {
    // Un plan que ya terminó (suele ser el periodo que este cobro iba a renovar) "venció".
    const ended = opts.planEndDate < dayKey(now, fmt.timeZone);
    rows.push({
      label: ended ? "Tu plan venció" : "Tu plan vence",
      value: longDay(new Date(`${opts.planEndDate}T12:00:00Z`), spanish(fmt), "UTC"),
    });
  }

  const box = dataBox(
    `${heading(opts.recurrence === "monthly" ? "Cobro mensual" : "Cobro automático", true)}<div class="spot big" style="font-family:${FONT_TITLE};font-size:38px;line-height:44px;font-weight:400;letter-spacing:-.03em;color:${DS.text};padding-top:4px">${escapeHtml(amount)}</div>
        <div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3};padding:2px 0 8px">${escapeHtml(plan ? `Plan ${plan} · ${gym}` : gym)}</div>
        ${rowsTable(rows)}`,
  );

  return renderRedesignMail(
    {
      subject: paymentFailedSubject(opts),
      preheader: `No pudimos cobrar ${plan ? `tu plan ${plan}` : "tu plan"} de ${amount}. ${payUrl ? "Págalo desde el link" : "Revisa tu tarjeta"} para seguir entrenando.`,
      greetingName: isText(opts.greetingName) ? opts.greetingName.trim() : "socio",
      titleHtml: titleHtml("No pudimos cobrar tu plan.", "tu plan"),
      content: content + box + (payUrl ? payButton(payUrl, amount) : ""),
      signatureSub: `Pagos de ${gym}`,
      footerNote: `Te escribimos porque tienes el cobro automático activado en ${gym}.`,
    },
    assets,
  );
}

export const paymentFailedSubject = (opts: PaymentFailedMail): string =>
  isText(opts.greetingName)
    ? `¡${opts.greetingName.trim()}, revisa tu tarjeta para seguir entrenando! 💳`
    : "¡Revisa tu tarjeta para seguir entrenando! 💳";
