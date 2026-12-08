import { sendMail } from "..";
import type { Mail } from "../../domain/mail";
import { getLogoImgHtml } from "../../domain/logo";
import { dailySummaryTemplate } from "../../domain/templates";
import { escapeHtml } from "../../../utils/html";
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

function renderBlock(opts: {
  heading: string;
  color: string;
  background: string;
  border: string;
  total: number;
  rows: ((border: string) => string)[];
}): string {
  if (opts.rows.length === 0) return "";
  const more = opts.total - opts.rows.length;
  const rows = opts.rows
    .map((row, idx) => row(idx === opts.rows.length - 1 ? "none" : "1px solid rgba(55,55,55,0.7)"))
    .join("");
  return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:24px;">
                <tr>
                  <td style="background-color:${opts.background}; border:1px solid ${opts.border}; border-radius:8px; padding:22px 26px;">
                    <p style="margin:0 0 16px; font-size:11px; font-weight:700; color:${opts.color}; letter-spacing:2px; text-transform:uppercase;">&#9679;&nbsp; ${escapeHtml(opts.heading)} (${opts.total})</p>
                    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${rows}</table>
                    ${more > 0 ? `<p style="margin:12px 0 0; font-size:13px; color:#9ca3af;">y ${more} más</p>` : ""}
                  </td>
                </tr>
              </table>`;
}

const cell = (border: string, text: string, color: string, last = false) =>
  `<td style="padding:11px ${last ? "0" : "16px"} 11px 0; color:${color}; font-size:14px; border-bottom:${border};">${escapeHtml(text)}</td>`;

export function renderDailySummaryHTML(opts: DailySummaryMail): string {
  const gymName = opts.gymName ?? "";
  const body = String(opts.body)
    .split(/\r?\n/)
    .map((line) =>
      line.trim() === ""
        ? `<p style="margin:0 0 12px; line-height:1.2;">&nbsp;</p>`
        : `<p style="color:#d1d5db; font-size:15px; line-height:1.8; margin:0 0 12px;">${escapeHtml(line)}</p>`,
    )
    .join("");

  const tomorrow = rowsOf(opts.expiringTomorrow);
  const today = rowsOf(opts.expiredToday);
  const maint = rowsOf(opts.maintenances);
  const appUrl = typeof opts.appUrl === "string" && /^https?:\/\//i.test(opts.appUrl) ? opts.appUrl : null;

  const replacements: Record<string, string> = {
    logoImg: getLogoImgHtml(opts.logoUrl, opts.gymName),
    gymName: escapeHtml(gymName),
    title: escapeHtml(opts.title),
    year: String(new Date().getFullYear()),
    BODY: body,
    EXPIRING_TOMORROW: renderBlock({
      heading: "Vencen mañana",
      color: "#f5b305",
      background: "#1c1608",
      border: "rgba(245,179,5,0.35)",
      total: tomorrow.total,
      rows: tomorrow.rows.map((r) => (b: string) => `<tr>${cell(b, r.name, "#e5e7eb")}${cell(b, r.plan, "#9ca3af", true)}</tr>`),
    }),
    EXPIRED_TODAY: renderBlock({
      heading: "Vencieron hoy",
      color: "#fca5a5",
      background: "#180a0a",
      border: "rgba(239,68,68,0.32)",
      total: today.total,
      rows: today.rows.map((r) => (b: string) => `<tr>${cell(b, r.name, "#e5e7eb")}${cell(b, r.plan, "#9ca3af", true)}</tr>`),
    }),
    MAINTENANCES: renderBlock({
      heading: "Mantenciones próximas",
      color: "#93c5fd",
      background: "#0a1220",
      border: "rgba(59,130,246,0.32)",
      total: maint.total,
      rows: maint.rows.map(
        (r) => (b: string) =>
          `<tr>${cell(b, r.name, "#e5e7eb")}${cell(b, r.overdue ? `${r.date} · atrasada` : r.date, r.overdue ? "#fca5a5" : "#9ca3af", true)}</tr>`,
      ),
    }),
    APP_BUTTON: appUrl
      ? `<table cellpadding="0" cellspacing="0" role="presentation" align="center" style="margin:8px auto 0;"><tr><td style="background-color:#f5b305; border-radius:8px;"><a href="${escapeHtml(appUrl)}" style="display:inline-block; padding:12px 28px; color:#0f0f0f; font-size:14px; font-weight:700; text-decoration:none;">Abrir DashCore</a></td></tr></table>`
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
