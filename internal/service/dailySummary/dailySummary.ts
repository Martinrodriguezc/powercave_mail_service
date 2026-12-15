import { sendMail } from "..";
import type { Mail } from "../../domain/mail";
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
import { escapeHtml } from "../../../utils/html";
import { formatMoney, gymFormat, type GymFormat } from "../../domain/format";
import type { MailContext } from "../mailLog";

export const DAILY_SUMMARY_SUBJECT_MAX = 200;
export const DAILY_SUMMARY_BODY_MAX = 4000;

interface DetailList<T> {
  total: number;
  rows: T[];
}

export type MachineCondition = "maintenance" | "broken" | null;

export interface DailySummaryMail extends Mail {
  title: string;
  body: string;
  appUrl?: string | null;
  /** Nombre del manager para el saludo. Sin él, "equipo". */
  greetingName?: string | null;
  sales?: {
    total: number;
    count: number;
    lastWeekTotal: number;
    plans: number;
    /** null si el gimnasio no vende productos (módulos de tienda apagados). */
    store: number | null;
    dailyPasses: number;
  };
  clients?: { entries: number; newClients: number };
  expiredToday?: DetailList<{ name: string; plan: string }>;
  expiringTomorrow?: DetailList<{ name: string; plan: string }>;
  expiringWeek?: number;
  maintenances?: DetailList<{
    name: string;
    quantity?: number;
    condition?: MachineCondition;
    /** Próxima mantención (YYYY-MM-DD) o null. */
    date: string | null;
    overdue: boolean;
  }>;
  /** Fecha local del resumen (YYYY-MM-DD). Sin ella, hoy en la zona del gimnasio. */
  date?: string | null;
  locale?: string | null;
  gymTimezone?: string | null;
}

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** Devuelve el primer problema del cuerpo, o null si sirve. */
export function validateDailySummary(body: unknown): string | null {
  const b = (body ?? {}) as Record<string, unknown>;
  for (const field of ["to", "subject", "title", "body"]) {
    if (!isText(b[field])) return `${field} is required`;
  }
  if ((b.subject as string).length > DAILY_SUMMARY_SUBJECT_MAX) return `subject must be at most ${DAILY_SUMMARY_SUBJECT_MAX} characters`;
  if ((b.body as string).length > DAILY_SUMMARY_BODY_MAX) return `body must be at most ${DAILY_SUMMARY_BODY_MAX} characters`;
  return null;
}

const NUMBER_WORDS = ["", "Un", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve", "Diez"];

// El payload viene del backend, pero un dato malo no puede tumbar el correo ni imprimir NaN.
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const rowsOf = <T>(list?: DetailList<T>): T[] => (Array.isArray(list?.rows) ? list!.rows : []);
const totalOf = (list?: DetailList<unknown>) => Math.max(num(list?.total), rowsOf(list).length);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const spanish = (fmt: GymFormat) => (fmt.locale.toLowerCase().startsWith("es") ? fmt.locale : "es");

/** El día del resumen a mediodía UTC, para leerle el día de la semana sin correrse de fecha. */
const summaryDay = (iso: string | null | undefined, fmt: GymFormat): Date => {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) return new Date(`${iso}T12:00:00Z`);
  const key = new Intl.DateTimeFormat("en-CA", { timeZone: fmt.timeZone }).format(new Date());
  return new Date(`${key}T12:00:00Z`);
};

const weekday = (date: Date, fmt: GymFormat) =>
  new Intl.DateTimeFormat(spanish(fmt), { timeZone: "UTC", weekday: "long" }).format(date);

/** "Sábado 19". */
const weekdayAndDay = (iso: string, fmt: GymFormat) => {
  const date = new Date(`${iso}T12:00:00Z`);
  return capitalize(`${weekday(date, fmt)} ${date.getUTCDate()}`);
};

/** "61% más que el miércoles pasado", o null sin semana pasada con qué comparar. */
const comparison = (sales: NonNullable<DailySummaryMail["sales"]>, day: Date, fmt: GymFormat): string | null => {
  const total = num(sales.total);
  const last = num(sales.lastWeekTotal);
  if (last <= 0) return null;
  const pct = Math.round((Math.abs(total - last) / last) * 100);
  const when = `el ${weekday(day, fmt)} pasado`;
  if (pct === 0) return `igual que ${when}`;
  return `${pct}% ${total > last ? "más" : "menos"} que ${when}`;
};

/** "Matías González y Diego Silva" o "Valentina Díaz, Camila Rojas, Tomás Araya y 2 más". */
const nameList = (names: string[], total: number): string => {
  const shown = names.slice(0, 3);
  const rest = Math.max(total, names.length) - shown.length;
  if (rest > 0) return `${shown.join(", ")} y ${rest} más`;
  if (shown.length <= 1) return shown.join("");
  return `${shown.slice(0, -1).join(", ")} y ${shown[shown.length - 1]}`;
};

/** Una fila de vencimientos: el nombre si es uno solo, el total y los nombres debajo si son varios. */
const expiringRow = (one: string, many: string, list?: DetailList<{ name: string }>): Row | null => {
  const total = totalOf(list);
  if (total === 0) return null;
  const names = rowsOf(list).map((r) => String(r?.name ?? ""));
  if (total === 1 && names.length === 1) return { label: one, value: names[0]! };
  return { label: many, value: plural(total, "cliente", "clientes"), ...(names.length > 0 && { names: nameList(names, total) }) };
};

function renderStats(opts: DailySummaryMail, fmt: GymFormat, day: Date): string {
  const blocks: string[] = [];
  const sales = opts.sales;
  if (sales && Number.isFinite(sales.total)) {
    const vs = comparison(sales, day, fmt);
    const rows: Row[] = [{ label: "Planes", value: formatMoney(num(sales.plans), fmt) }];
    if (typeof sales.store === "number") rows.push({ label: "Tienda", value: formatMoney(num(sales.store), fmt) });
    if (num(sales.dailyPasses) > 0) rows.push({ label: "Pases diarios", value: formatMoney(num(sales.dailyPasses), fmt) });
    blocks.push(`${heading("Ventas de hoy", true)}<div class="spot big" style="font-family:${FONT_TITLE};font-size:38px;line-height:44px;font-weight:400;letter-spacing:-.03em;color:${DS.text};padding-top:4px">${escapeHtml(formatMoney(sales.total, fmt))}</div>
        <div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3};padding:2px 0 8px">${escapeHtml([plural(num(sales.count), "venta", "ventas"), vs].filter(Boolean).join(" · "))}</div>
        ${rowsTable(rows)}`);
  }

  const clientRows: Row[] = [];
  if (opts.clients) {
    clientRows.push({ label: "Ingresos al gimnasio", value: String(num(opts.clients.entries)) });
    clientRows.push({ label: "Clientes nuevos", value: String(num(opts.clients.newClients)) });
  }
  const today = expiringRow("Vence hoy", "Vencen hoy", opts.expiredToday);
  const tomorrow = expiringRow("Vence mañana", "Vencen mañana", opts.expiringTomorrow);
  if (today) clientRows.push(today);
  if (tomorrow) clientRows.push(tomorrow);
  const week = num(opts.expiringWeek);
  if (week > 0) clientRows.push({ label: "Vencen esta semana", value: plural(week, "cliente", "clientes") });
  if (clientRows.length > 0) blocks.push(`${heading("Clientes", blocks.length === 0)}\n        ${rowsTable(clientRows)}`);

  const machines = rowsOf(opts.maintenances);
  if (machines.length > 0) {
    const rows = machines.map((m): Row => {
      const label = m.quantity && m.quantity > 1 ? `${m.name} (×${m.quantity})` : m.name;
      if (m.condition === "maintenance") return { label, value: "En mantención", valueColor: DS.accentText };
      if (m.condition === "broken") return { label, value: "Fuera de servicio", valueColor: DS.accentText };
      if (m.overdue) return { label, value: "Atrasada", valueColor: DS.bad };
      return { label, value: typeof m.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(m.date) ? weekdayAndDay(m.date, fmt) : "" };
    });
    const more = num(opts.maintenances?.total) - machines.length;
    if (more > 0) rows.push({ label: `y ${more} más en DashCore`, value: "" });
    blocks.push(`${heading("Mantenciones", blocks.length === 0)}\n        ${rowsTable(rows)}`);
  }

  return blocks.length === 0 ? "" : dataBox(blocks.join(""));
}

/** "Vendiste $835.460, un 61% más que el miércoles pasado. Un plan vence mañana." */
function preheader(opts: DailySummaryMail, fmt: GymFormat, day: Date): string {
  const parts: string[] = [];
  if (opts.sales && Number.isFinite(opts.sales.total)) {
    const vs = comparison(opts.sales, day, fmt);
    parts.push(`Vendiste ${formatMoney(opts.sales.total, fmt)}${vs ? `, ${vs.startsWith("igual") ? "" : "un "}${vs}` : ""}.`);
  }
  const tomorrow = totalOf(opts.expiringTomorrow);
  if (tomorrow > 0) {
    const n = NUMBER_WORDS[tomorrow] ?? String(tomorrow);
    parts.push(tomorrow === 1 ? `${n} plan vence mañana.` : `${n} planes vencen mañana.`);
  }
  return parts.join(" ") || opts.title;
}

export function renderDailySummaryHTML(opts: DailySummaryMail, assets: RedesignAssets = MAIL_ASSETS): string {
  const fmt = gymFormat(opts);
  const day = summaryDay(opts.date, fmt);
  const gymName = opts.gymName ?? "";
  const appUrl = typeof opts.appUrl === "string" && /^https?:\/\//i.test(opts.appUrl) ? opts.appUrl : null;
  const appLink = appUrl
    ? `<p class="acts" style="margin:24px 0 0;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(appUrl)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">Ver el detalle en DashCore</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`
    : "";

  return renderRedesignMail(
    {
      subject: opts.subject,
      preheader: preheader(opts, fmt, day),
      greetingName: opts.greetingName?.trim() || "equipo",
      titleHtml: titleHtml(opts.title, gymName),
      content: paragraphs(opts.body, true) + renderStats(opts, fmt, day) + appLink,
      signatureSub: "dashcore.cl",
      footerNote: `Te escribimos porque tienes activado el resumen diario de ${gymName || "tu gimnasio"}. Lo cambias en Configuración › Mails automáticos.`,
    },
    assets,
  );
}

export const sendDailySummaryMail = async (opts: DailySummaryMail, ctx: MailContext): Promise<void> => {
  const problem = validateDailySummary(opts);
  if (problem) throw new Error(problem);

  // Sin logoUrl: el diseño nuevo no lleva el logo del gimnasio y sendMail lo
  // adjuntaría igual, colgando sin referencia.
  await sendMail(
    {
      to: opts.to,
      subject: opts.subject,
      html: renderDailySummaryHTML(opts),
      gymName: opts.gymName ?? undefined,
    },
    { log: { context: ctx, mailType: "daily_summary" } },
  );
};

// Datos de ejemplo de la vista previa: los mismos del demo del rediseño.
const PREVIEW_VARIABLES = (gymName: string): Record<string, string> => ({
  nombre: "Rodrigo",
  gimnasio: gymName,
  ventas_hoy: "$835.460",
  por_vencer: "1",
  vencidos: "1",
  mantenciones: "3",
});

export interface DailySummaryPreviewInput {
  subject: string;
  title: string;
  body: string;
  gymName: string;
}

/**
 * El correo tal cual se enviaría, con datos de ejemplo. Las imágenes van como
 * data URI porque no hay adjuntos.
 */
export function renderDailySummaryPreview(input: DailySummaryPreviewInput): {
  subject: string;
  html: string;
} {
  const vars = PREVIEW_VARIABLES(input.gymName);
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
  const html = renderDailySummaryHTML(
    {
      to: "preview@dashcore.cl",
      subject: fill(input.subject),
      title: fill(input.title),
      body: fill(input.body),
      gymName: input.gymName,
      greetingName: vars.nombre,
      appUrl: "https://app.dashcore.cl",
      sales: { total: 835460, count: 25, lastWeekTotal: 518920, plans: 698000, store: 107460, dailyPasses: 30000 },
      clients: { entries: 87, newClients: 3 },
      expiredToday: { total: 1, rows: [{ name: "Matías González", plan: "Mensual Full" }] },
      expiringTomorrow: { total: 1, rows: [{ name: "Valentina Díaz", plan: "Trimestral" }] },
      expiringWeek: 8,
      maintenances: {
        total: 3,
        rows: [
          { name: "Cinta Matrix T50", quantity: 1, condition: "maintenance", date: null, overdue: false },
          { name: "Elíptica Life Fitness", quantity: 1, condition: "broken", date: null, overdue: false },
          { name: "Remo Concept2", quantity: 4, condition: null, date: nextSaturday(), overdue: false },
        ],
      },
    },
    previewAssets(),
  );
  return { subject: fill(input.subject), html };
}

const nextSaturday = (): string => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7));
  return d.toISOString().slice(0, 10);
};
