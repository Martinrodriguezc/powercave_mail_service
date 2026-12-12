import { sendMail } from "..";
import type { Mail } from "../../domain/mail";
import { DASHCORE_LOGOS, getLogoCid } from "../../domain/logo";
import { dailySummaryTemplate } from "../../domain/templates";
import { escapeHtml } from "../../../utils/html";
import { gymFormat, type GymFormat } from "../../domain/format";
import type { MailContext } from "../mailLog";

export const DAILY_SUMMARY_SUBJECT_MAX = 200;
export const DAILY_SUMMARY_BODY_MAX = 4000;

interface DetailList<T> {
  total: number;
  rows: T[];
}

export interface DailySummaryMail extends Mail {
  title: string;
  body: string;
  appUrl?: string | null;
  expiringTomorrow?: DetailList<{ name: string; plan: string }>;
  expiredToday?: DetailList<{ name: string; plan: string }>;
  maintenances?: DetailList<{ name: string; date: string; overdue: boolean }>;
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

const rowsOf = <T>(list?: DetailList<T>): { rows: T[]; total: number } => {
  const rows = Array.isArray(list?.rows) ? list!.rows : [];
  const total = Number.isFinite(list?.total) ? Math.max(list!.total, rows.length) : rows.length;
  return { rows, total };
};

// Colores del tema claro del rediseño (tokens.css). El correo no lee CSS
// variables: van fijos aquí, con el mismo nombre que en el front.
export const DS = {
  text: "#0e1015",
  text2: "#464c5a",
  text3: "#767d8d",
  line: "#eceef2",
  surface: "#f6f7f9",
  accent: "#dd920d",
  onAccent: "#0e1015",
  warn: "#b87607",
  bad: "#d33a47",
  info: "#3f6fc8",
} as const;

export const FONT_TITLE = "'Red Hat Display','Segoe UI',Helvetica,Arial,sans-serif";

/**
 * Un bloque de detalle como RowList del rediseño: punto de color con el
 * título y el total (Badge), y filas con el nombre a la izquierda y el
 * detalle a la derecha.
 */
function renderBlock(opts: {
  heading: string;
  dot: string;
  total: number;
  rows: { left: string; right: string; rightColor?: string }[];
}): string {
  if (opts.rows.length === 0) return "";
  const more = opts.total - opts.rows.length;
  const rows = opts.rows
    .map(
      (row, i) => `<tr>
          <td style="padding:11px 0; font-size:14px; font-weight:600; color:${DS.text}; border-top:${i === 0 ? "none" : `1px solid ${DS.line}`};">${escapeHtml(row.left)}</td>
          <td align="right" style="padding:11px 0 11px 12px; font-size:13px; color:${row.rightColor ?? DS.text3}; border-top:${i === 0 ? "none" : `1px solid ${DS.line}`}; white-space:nowrap;">${escapeHtml(row.right)}</td>
        </tr>`,
    )
    .join("");
  return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 14px; background-color:${DS.surface}; border:1px solid ${DS.line}; border-radius:14px;">
      <tr>
        <td style="padding:16px 20px 6px;">
          <p style="margin:0 0 4px; font-size:13px; font-weight:700; color:${DS.text};"><span style="color:${opts.dot}; font-size:12px;">&#9679;</span>&nbsp; ${escapeHtml(opts.heading)} <span style="color:${DS.text3}; font-weight:600;">· ${opts.total}</span></p>
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;">${rows}</table>
          ${more > 0 ? `<p style="margin:2px 0 12px; font-size:12px; color:${DS.text3};">y ${more} más en DashCore</p>` : `<div style="height:8px; line-height:8px;">&nbsp;</div>`}
        </td>
      </tr>
    </table>`;
}

/** Dónde apuntan las imágenes: CID adjunto al enviar, URL o data URI en la vista previa. */
export interface DailySummaryAssets {
  gymLogoSrc: string | null;
  dashcoreLogoSrc: string;
}

const mailAssets = (opts: DailySummaryMail): DailySummaryAssets => ({
  gymLogoSrc:
    typeof opts.logoUrl === "string" && opts.logoUrl.trim() !== ""
      ? `cid:${getLogoCid(opts.gymName)}`
      : null,
  // Variante para fondo claro: el pie va sobre el gris del rediseño.
  dashcoreLogoSrc: "cid:dashcore_logo_light",
});

const longDate = (iso: string | null | undefined, fmt: GymFormat): string => {
  const date = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00Z`) : new Date();
  const text = new Intl.DateTimeFormat(fmt.locale, {
    timeZone: iso ? "UTC" : fmt.timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export function renderDailySummaryHTML(
  opts: DailySummaryMail,
  assets: DailySummaryAssets = mailAssets(opts),
): string {
  const gymName = opts.gymName ?? "";
  const lines = String(opts.body).split(/\r?\n/).filter((line) => line.trim() !== "");
  const body = lines
    .map(
      (line) =>
        `<p style="margin:0 0 12px; font-size:15px; line-height:1.6; color:${DS.text2};">${escapeHtml(line)}</p>`,
    )
    .join("");

  const tomorrow = rowsOf(opts.expiringTomorrow);
  const today = rowsOf(opts.expiredToday);
  const maint = rowsOf(opts.maintenances);
  const appUrl = typeof opts.appUrl === "string" && /^https?:\/\//i.test(opts.appUrl) ? opts.appUrl : null;

  const replacements: Record<string, string> = {
    gymName: escapeHtml(gymName),
    title: escapeHtml(opts.title),
    year: String(new Date().getFullYear()),
    DATE: escapeHtml(longDate(opts.date, gymFormat(opts))),
    PREHEADER: escapeHtml(lines.slice(1, 2).join(" ") || opts.title),
    BODY: body,
    GYM_LOGO: assets.gymLogoSrc
      ? `<td valign="middle" style="padding-right:12px; line-height:0;"><img src="${escapeHtml(assets.gymLogoSrc)}" alt="" width="40" height="40" border="0" style="display:block; width:40px; height:40px; border-radius:12px; object-fit:cover; outline:none;"></td>`
      : "",
    DASHCORE_LOGO: escapeHtml(assets.dashcoreLogoSrc),
    EXPIRING_TOMORROW: renderBlock({
      heading: "Vencen mañana",
      dot: DS.warn,
      total: tomorrow.total,
      rows: tomorrow.rows.map((r) => ({ left: r.name, right: r.plan })),
    }),
    EXPIRED_TODAY: renderBlock({
      heading: "Vencieron hoy",
      dot: DS.bad,
      total: today.total,
      rows: today.rows.map((r) => ({ left: r.name, right: r.plan })),
    }),
    MAINTENANCES: renderBlock({
      heading: "Mantenciones próximas",
      dot: DS.info,
      total: maint.total,
      rows: maint.rows.map((r) => ({
        left: r.name,
        right: r.overdue ? `${r.date} · atrasada` : r.date,
        ...(r.overdue && { rightColor: DS.bad }),
      })),
    }),
    APP_BUTTON: appUrl
      ? `<table cellpadding="0" cellspacing="0" role="presentation"><tr><td style="background-color:${DS.accent}; border-radius:12px;"><a href="${escapeHtml(appUrl)}" style="display:inline-block; padding:12px 24px; font-family:${FONT_TITLE}; font-size:14px; font-weight:700; color:${DS.onAccent}; text-decoration:none;">Abrir DashCore</a></td></tr></table>`
      : "",
  };

  return dailySummaryTemplate.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
    key in replacements ? replacements[key]! : match,
  );
}

export const sendDailySummaryMail = async (opts: DailySummaryMail, ctx: MailContext): Promise<void> => {
  const problem = validateDailySummary(opts);
  if (problem) throw new Error(problem);

  await sendMail(
    {
      to: opts.to,
      subject: opts.subject,
      html: renderDailySummaryHTML(opts),
      logoUrl: opts.logoUrl ?? undefined,
      gymName: opts.gymName ?? undefined,
    },
    { log: { context: ctx, mailType: "daily_summary" } },
  );
};

// Datos de ejemplo de la vista previa: los mismos que muestra el front (demo `M1`).
const PREVIEW_VARIABLES = (gymName: string): Record<string, string> => ({
  nombre: "Camila",
  gimnasio: gymName,
  ventas_hoy: "$412.500",
  por_vencer: "4",
  vencidos: "2",
  mantenciones: "3",
});

export interface DailySummaryPreviewInput {
  subject: string;
  title: string;
  body: string;
  gymName: string;
  logoUrl?: string | null;
}

/**
 * El correo tal cual se enviaría, con datos de ejemplo. Las imágenes van
 * visibles (URL del logo y data URI de DashCore) porque no hay adjuntos.
 */
export function renderDailySummaryPreview(input: DailySummaryPreviewInput): {
  subject: string;
  html: string;
} {
  const vars = PREVIEW_VARIABLES(input.gymName);
  const fill = (text: string) =>
    text.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
  const logo =
    typeof input.logoUrl === "string" && /^https?:\/\//i.test(input.logoUrl.trim())
      ? input.logoUrl.trim()
      : null;
  const dashcore = DASHCORE_LOGOS.find((l) => l.cid === "dashcore_logo_light")!;
  const html = renderDailySummaryHTML(
    {
      to: "preview@dashcore.cl",
      subject: fill(input.subject),
      title: fill(input.title),
      body: fill(input.body),
      gymName: input.gymName,
      logoUrl: logo,
      appUrl: "https://app.dashcore.cl",
      expiringTomorrow: {
        total: 4,
        rows: [
          { name: "Benjamín Soto", plan: "Mensual Full" },
          { name: "Josefa Fuentes", plan: "Trimestral" },
          { name: "Diego Rojas", plan: "Mensual Estudiante" },
        ],
      },
      expiredToday: {
        total: 2,
        rows: [
          { name: "Valentina Díaz", plan: "Semanal" },
          { name: "Tomás Muñoz", plan: "Mensual Full" },
        ],
      },
      maintenances: {
        total: 3,
        rows: [
          { name: "Trotadora Life Fitness", date: "2026-12-04", overdue: true },
          { name: "Bicicleta Spinning 3", date: "2026-12-10", overdue: false },
          { name: "Prensa de piernas", date: "2026-12-12", overdue: false },
        ],
      },
    },
    { gymLogoSrc: logo, dashcoreLogoSrc: `data:image/png;base64,${dashcore.base64}` },
  );
  return { subject: fill(input.subject), html };
}
