import type { MailType } from "@prisma/client";
import { sendMail } from "..";
import { clientNoticeTemplate } from "../../domain/templates";
import { DASHCORE_LOGOS, getLogoCid } from "../../domain/logo";
import { escapeHtml } from "../../../utils/html";
import { DailyEmailLimitReachedError, type MailContext } from "../mailLog";
import { DS, FONT_TITLE } from "../dailySummary/dailySummary";

export const CLIENT_NOTICE_KINDS = ["expiring", "expired", "inactive"] as const;
export type ClientNoticeKind = (typeof CLIENT_NOTICE_KINDS)[number];

export const CLIENT_NOTICE_LIMITS = { subject: 200, title: 120, body: 4000 } as const;
export const CLIENT_NOTICE_MAX_PER_REQUEST = 100;

const MAIL_TYPE: Record<ClientNoticeKind, MailType> = {
  expiring: "client_expiring",
  expired: "client_expired",
  inactive: "client_inactive",
};

const LABEL: Record<ClientNoticeKind, string> = {
  expiring: "Tu plan",
  expired: "Tu plan",
  inactive: "Te extrañamos",
};

// Las mismas tiendas que manda el backend en las invitaciones; se usan si no llegan.
const DEFAULT_STORE_LINKS = {
  appStoreLink: "https://apps.apple.com/cl/app/dashcore-members/id6761695440",
  googlePlayLink: "https://play.google.com/store/apps/details?id=cl.dashcore.clientapp",
};

export interface ClientNotice {
  to: string;
  subject: string;
  title: string;
  body: string;
  publicId?: string | null;
  clientName?: string | null;
}

export interface ClientNoticeRequest {
  kind: ClientNoticeKind;
  notices: ClientNotice[];
  gymName?: string | null;
  logoUrl?: string | null;
  ctaUrl?: string | null;
  appStoreLink?: string | null;
  googlePlayLink?: string | null;
}

interface ClientNoticeAssets {
  gymLogoSrc: string | null;
  dashcoreLogoSrc: string;
}

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const httpUrl = (v: unknown): string | null =>
  typeof v === "string" && /^https?:\/\//i.test(v.trim()) ? v.trim() : null;

/** Devuelve el primer problema del cuerpo, o null si sirve. */
export function validateClientNoticeRequest(body: unknown): string | null {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!CLIENT_NOTICE_KINDS.includes(b.kind as ClientNoticeKind))
    return `kind must be one of: ${CLIENT_NOTICE_KINDS.join(", ")}`;
  if (!Array.isArray(b.notices) || b.notices.length === 0) return "notices must be a non-empty array";
  if (b.notices.length > CLIENT_NOTICE_MAX_PER_REQUEST)
    return `notices must have at most ${CLIENT_NOTICE_MAX_PER_REQUEST} items`;
  for (const [i, raw] of (b.notices as unknown[]).entries()) {
    const n = (raw ?? {}) as Record<string, unknown>;
    for (const field of ["to", "subject", "title", "body"] as const) {
      if (!isText(n[field])) return `notices[${i}].${field} is required`;
      if (field !== "to" && (n[field] as string).length > CLIENT_NOTICE_LIMITS[field])
        return `notices[${i}].${field} must be at most ${CLIENT_NOTICE_LIMITS[field]} characters`;
    }
  }
  return null;
}

export function renderClientNoticeHTML(
  notice: Pick<ClientNotice, "title" | "body">,
  request: Omit<ClientNoticeRequest, "notices">,
  assets: ClientNoticeAssets,
): string {
  const lines = String(notice.body).split(/\r?\n/).filter((line) => line.trim() !== "");
  const ctaUrl = httpUrl(request.ctaUrl);
  const appStore = httpUrl(request.appStoreLink) ?? DEFAULT_STORE_LINKS.appStoreLink;
  const googlePlay = httpUrl(request.googlePlayLink) ?? DEFAULT_STORE_LINKS.googlePlayLink;
  const link = (href: string, text: string) =>
    `<a href="${escapeHtml(href)}" style="color:${DS.text2}; font-weight:600; text-decoration:underline;">${text}</a>`;

  const replacements: Record<string, string> = {
    gymName: escapeHtml(request.gymName ?? ""),
    title: escapeHtml(notice.title),
    year: String(new Date().getFullYear()),
    LABEL: escapeHtml(LABEL[request.kind]),
    PREHEADER: escapeHtml(lines.slice(1, 2).join(" ") || notice.title),
    BODY: lines
      .map(
        (line) =>
          `<p style="margin:0 0 12px; font-size:15px; line-height:1.6; color:${DS.text2};">${escapeHtml(line)}</p>`,
      )
      .join(""),
    GYM_LOGO: assets.gymLogoSrc
      ? `<td valign="middle" style="padding-right:12px; line-height:0;"><img src="${escapeHtml(assets.gymLogoSrc)}" alt="" width="40" height="40" border="0" style="display:block; width:40px; height:40px; border-radius:12px; object-fit:cover; outline:none;"></td>`
      : "",
    DASHCORE_LOGO: escapeHtml(assets.dashcoreLogoSrc),
    APP_BUTTON: ctaUrl
      ? `<table cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 14px;"><tr><td style="background-color:${DS.accent}; border-radius:12px;"><a href="${escapeHtml(ctaUrl)}" style="display:inline-block; padding:12px 24px; font-family:${FONT_TITLE}; font-size:14px; font-weight:700; color:${DS.onAccent}; text-decoration:none;">Abrir la App</a></td></tr></table>`
      : "",
    STORE_LINKS: `<p style="margin:0; font-size:13px; color:${DS.text3};">Descarga la App: ${link(appStore, "App Store")} · ${link(googlePlay, "Google Play")}</p>`,
  };

  return clientNoticeTemplate.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
    key in replacements ? replacements[key]! : match,
  );
}

const mailAssets = (request: Omit<ClientNoticeRequest, "notices">): ClientNoticeAssets => ({
  gymLogoSrc: httpUrl(request.logoUrl) ? `cid:${getLogoCid(request.gymName)}` : null,
  dashcoreLogoSrc: "cid:dashcore_logo_light",
});

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export interface ClientNoticeResult {
  results: { to: string; status: "sent" | "failed" }[];
  limitReached: boolean;
}

/**
 * Manda los avisos uno a uno (con pausa, para no pasar el límite de Resend),
 * con los logos adjuntos por CID. Si se agota el cupo diario del gimnasio,
 * corta ahí y lo informa: el backend no reintenta ese día.
 */
export async function sendClientNotices(
  request: ClientNoticeRequest,
  ctx: MailContext,
): Promise<ClientNoticeResult> {
  const results: ClientNoticeResult["results"] = [];
  const assets = mailAssets(request);
  for (const [i, notice] of request.notices.entries()) {
    if (i > 0) await delay(1000);
    try {
      await sendMail(
        {
          to: notice.to,
          subject: notice.subject,
          html: renderClientNoticeHTML(notice, request, assets),
          logoUrl: httpUrl(request.logoUrl) ?? undefined,
          gymName: request.gymName ?? undefined,
        },
        {
          log: {
            context: ctx,
            mailType: MAIL_TYPE[request.kind],
            publicId: notice.publicId ?? null,
            clientName: notice.clientName ?? null,
          },
        },
      );
      results.push({ to: notice.to, status: "sent" });
    } catch (error) {
      if (error instanceof DailyEmailLimitReachedError) return { results, limitReached: true };
      results.push({ to: notice.to, status: "failed" });
    }
  }
  return { results, limitReached: false };
}

// Datos de ejemplo de la vista previa: los mismos que muestra el front.
const PREVIEW_VARIABLES = (gymName: string): Record<string, string> => ({
  nombre: "Camila",
  gimnasio: gymName,
  plan: "Mensual Full",
  dias: "3",
  dias_sin_venir: "16",
});

/** El aviso tal cual se enviaría, con datos de ejemplo. Las imágenes van visibles (URL y data URI). */
export function renderClientNoticePreview(input: {
  kind: ClientNoticeKind;
  subject: string;
  title: string;
  body: string;
  gymName: string;
  logoUrl?: string | null;
}): { subject: string; html: string } {
  const vars = PREVIEW_VARIABLES(input.gymName);
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
  const logo = httpUrl(input.logoUrl);
  const dashcore = DASHCORE_LOGOS.find((l) => l.cid === "dashcore_logo_light")!;
  const html = renderClientNoticeHTML(
    { title: fill(input.title), body: fill(input.body) },
    { kind: input.kind, gymName: input.gymName, logoUrl: logo },
    { gymLogoSrc: logo, dashcoreLogoSrc: `data:image/png;base64,${dashcore.base64}` },
  );
  return { subject: fill(input.subject), html };
}
