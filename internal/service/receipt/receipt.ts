import type { Mail } from "../../domain/mail";
import { escapeHtml } from "../../../utils/html";
import { formatMoney, gymFormat, type GymFormat } from "../../domain/format";
import { sendMail } from "../mail";
import type { MailContext } from "../mailLog";
import {
  DS,
  FONT_TEXT,
  FONT_TITLE,
  MAIL_ASSETS,
  dataBox,
  heading,
  paragraphs,
  previewAssets,
  renderRedesignMail,
  rowsTable,
  titleHtml,
  type RedesignAssets,
  type Row,
} from "../redesign/layout";

export const RECEIPT_ITEM_KINDS = ["plan", "enrollment", "store"] as const;
export type ReceiptItemKind = (typeof RECEIPT_ITEM_KINDS)[number];

export interface ReceiptItem {
  kind: ReceiptItemKind;
  label: string;
  /** Monto de la línea (precio × cantidad). */
  amount: number;
  quantity: number;
}

/**
 * Comprobante de un pago con el diseño del demo (`correos/pagos/comprobante-plan.html`
 * y `comprobante-tienda.html`). Uno por evento de pago: se adapta a si trae
 * plan, productos o las dos cosas. Solo lo manda el backend a gyms con la UI nueva.
 */
export interface ReceiptMail extends Mail {
  greetingName?: string | null;
  gymAddress?: string | null;
  items: ReceiptItem[];
  total: number;
  /** Nombres de los medios de pago, en orden. */
  methods: string[];
  /** Cuándo se pagó (ISO). */
  paidAt: string;
  /** Hasta cuándo vale el plan (YYYY-MM-DD local del gimnasio). */
  validUntil?: string | null;
  /** Cobro automático de un ciclo. */
  recurring?: boolean | null;
  currency?: string | null;
  locale?: string | null;
  gymTimezone?: string | null;
}

type Variant = "plan" | "store" | "mixed" | "generic" | "recurring";

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const spanish = (fmt: GymFormat) => (fmt.locale.toLowerCase().startsWith("es") ? fmt.locale : "es");
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dayKey = (date: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);
const itemsOf = (opts: ReceiptMail): ReceiptItem[] => (Array.isArray(opts.items) ? opts.items : []);
const gymOf = (opts: ReceiptMail) => (isText(opts.gymName) ? opts.gymName.trim() : "tu gimnasio");

/** "Viernes 15 de enero" en la zona indicada. */
const longDay = (date: Date, locale: string, timeZone: string): string => {
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone, ...o }).format(date);
  return capitalize(`${part({ weekday: "long" })} ${part({ day: "numeric" })} de ${part({ month: "long" })}`);
};

const isDayKey = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));

const validUntilLabel = (opts: ReceiptMail, fmt: GymFormat): string | null =>
  isDayKey(opts.validUntil) ? longDay(new Date(`${opts.validUntil}T12:00:00Z`), spanish(fmt), "UTC") : null;

/** "Hoy a las 18:32" si se pagó hoy en el gimnasio; si no, el día. */
const paidLabel = (iso: unknown, now: Date, fmt: GymFormat): string | null => {
  if (typeof iso !== "string") return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  if (dayKey(date, fmt.timeZone) !== dayKey(now, fmt.timeZone)) return longDay(date, spanish(fmt), fmt.timeZone);
  const time = new Intl.DateTimeFormat("es-CL", { timeZone: fmt.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  return `Hoy a las ${time}`;
};

function variantOf(opts: ReceiptMail): Variant {
  const items = itemsOf(opts);
  const hasPlan = items.some((i) => i.kind === "plan");
  const hasStore = items.some((i) => i.kind === "store");
  if (opts.recurring && hasPlan) return "recurring";
  if (hasPlan && hasStore) return "mixed";
  if (hasPlan) return "plan";
  if (hasStore && items.every((i) => i.kind === "store")) return "store";
  return "generic";
}

const firstPlan = (opts: ReceiptMail) => itemsOf(opts).find((i) => i.kind === "plan")?.label.trim() ?? null;

const itemLabel = (item: ReceiptItem): string => {
  const label = String(item.label ?? "").trim();
  const named = item.kind === "plan" ? `Plan ${label}` : label;
  return item.quantity > 1 ? `${named} (×${item.quantity})` : named;
};

export const receiptSubject = (opts: ReceiptMail): string => {
  const name = isText(opts.greetingName) ? opts.greetingName.trim() : null;
  const gym = gymOf(opts);
  switch (variantOf(opts)) {
    case "plan":
      return name ? `¡Listo, ${name}! Tu plan en ${gym} ya está activo 🎉` : `¡Listo! Tu plan en ${gym} ya está activo 🎉`;
    case "recurring":
      return name ? `¡${name}, se renovó tu plan en ${gym}! 🎉` : `¡Se renovó tu plan en ${gym}! 🎉`;
    default:
      return name ? `¡Gracias por tu compra, ${name}! 🛍️` : "¡Gracias por tu compra! 🛍️";
  }
};

export function renderReceiptHTML(opts: ReceiptMail, assets: RedesignAssets = MAIL_ASSETS, now: Date = new Date()): string {
  const fmt = gymFormat(opts);
  const gym = gymOf(opts);
  const variant = variantOf(opts);
  const total = formatMoney(num(opts.total), fmt);
  const plan = firstPlan(opts);
  const until = validUntilLabel(opts, fmt);
  const untilShort = until ? until.charAt(0).toLowerCase() + until.slice(1) : null;

  const copy: Record<Variant, { title: string; highlight: string; body: string; preheader: string }> = {
    plan: {
      title: `Tu plan en ${gym} ya está activo.`,
      highlight: gym,
      body: "Gracias por tu compra. Ya puedes entrar con tu QR desde la App DashCore.",
      preheader: `Pagaste ${total} por el plan ${plan}.${untilShort ? ` Vale hasta el ${untilShort}.` : ""}`,
    },
    recurring: {
      title: `Se renovó tu plan en ${gym}.`,
      highlight: gym,
      body: "Cobramos tu plan con el cobro automático. Tu plan sigue activo.",
      preheader: `Cobramos ${total} por tu plan ${plan}.${untilShort ? ` Vale hasta el ${untilShort}.` : ""}`,
    },
    store: {
      title: `Gracias por tu compra en ${gym}.`,
      highlight: gym,
      body: "Aquí tienes el detalle de lo que compraste en la tienda del gimnasio.",
      preheader: `Pagaste ${total} en la tienda de ${gym}. Aquí está el detalle.`,
    },
    mixed: {
      title: `Gracias por tu compra en ${gym}.`,
      highlight: gym,
      body: "Tu plan ya está activo y aquí tienes el detalle de todo lo que compraste.",
      preheader: `Pagaste ${total} en ${gym}. Aquí está el detalle.`,
    },
    generic: {
      title: `Gracias por tu compra en ${gym}.`,
      highlight: gym,
      body: "Aquí tienes el detalle de tu compra.",
      preheader: `Pagaste ${total} en ${gym}. Aquí está el detalle.`,
    },
  };
  const c = copy[variant];

  const methods = (Array.isArray(opts.methods) ? opts.methods : []).filter(isText).map((m) => m.trim());
  const meta = [methods.join(" + "), paidLabel(opts.paidAt, now, fmt)].filter(Boolean).join(" · ");
  const rows: Row[] = itemsOf(opts).map((item) => ({ label: itemLabel(item), value: formatMoney(num(item.amount), fmt), wrap: false }));
  if (until && (variant === "plan" || variant === "mixed" || variant === "recurring")) rows.push({ label: "Válido hasta", value: until });
  const address = isText(opts.gymAddress) ? opts.gymAddress.trim() : null;
  rows.push({ label: "Gimnasio", value: address ? `${gym} · ${address}` : gym, wrap: true });

  const box = dataBox(
    `${heading("Total pagado", true)}<div class="spot big" style="font-family:${FONT_TITLE};font-size:38px;line-height:44px;font-weight:400;letter-spacing:-.03em;color:${DS.text};padding-top:4px">${escapeHtml(total)}</div>
        ${meta ? `<div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3};padding:2px 0 8px">${escapeHtml(meta)}</div>` : ""}
        ${rowsTable(rows)}`,
  );

  return renderRedesignMail(
    {
      subject: receiptSubject(opts),
      preheader: c.preheader,
      greetingName: isText(opts.greetingName) ? opts.greetingName.trim() : "socio",
      titleHtml: titleHtml(c.title, c.highlight),
      content: paragraphs(c.body, true) + box,
      signatureSub: `Pagos de ${gym}`,
      footerNote:
        variant === "recurring"
          ? `Te escribimos porque tienes el cobro automático activado en ${gym}.`
          : `Te escribimos porque compraste en ${gym} con este correo.`,
    },
    assets,
  );
}

/** Devuelve el primer problema del cuerpo, o null si sirve. */
export function validateReceipt(body: unknown): string | null {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!isText(b.to)) return "to is required";
  if (!Array.isArray(b.items) || b.items.length === 0) return "items must be a non-empty array";
  for (const [i, raw] of (b.items as unknown[]).entries()) {
    const item = (raw ?? {}) as Record<string, unknown>;
    if (!RECEIPT_ITEM_KINDS.includes(item.kind as ReceiptItemKind)) return `items[${i}].kind is invalid`;
    if (!isText(item.label)) return `items[${i}].label is required`;
    if (typeof item.amount !== "number" || !Number.isFinite(item.amount)) return `items[${i}].amount must be a number`;
  }
  if (typeof b.total !== "number" || !Number.isFinite(b.total)) return "total must be a number";
  if (!isText(b.paidAt)) return "paidAt is required";
  return null;
}

export const sendReceiptEmail = async (opts: ReceiptMail, ctx: MailContext): Promise<void> => {
  const problem = validateReceipt(opts);
  if (problem) throw new Error(problem);
  await sendMail(
    {
      to: opts.to,
      subject: receiptSubject(opts),
      html: renderReceiptHTML(opts),
      gymName: opts.gymName ?? undefined,
    },
    { log: { context: ctx, mailType: "receipt" } },
  );
};

/** El comprobante mixto de ejemplo, para la vista previa de Configuración. */
export function renderReceiptPreview(gymName: string): { subject: string; html: string } {
  const opts: ReceiptMail = {
    to: "preview@dashcore.cl",
    subject: "",
    gymName,
    greetingName: "Camila",
    items: [
      { kind: "plan", label: "Mensual Full", amount: 35000, quantity: 1 },
      { kind: "store", label: "Proteína Whey 2 lb", amount: 38990, quantity: 1 },
      { kind: "store", label: "Barra proteica", amount: 5000, quantity: 2 },
    ],
    total: 78990,
    methods: ["Efectivo", "Débito"],
    paidAt: new Date().toISOString(),
    validUntil: new Date(Date.now() + 31 * 864e5).toISOString().slice(0, 10),
  };
  return { subject: receiptSubject(opts), html: renderReceiptHTML(opts, previewAssets()) };
}
