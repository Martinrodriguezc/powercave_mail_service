import { ManagerWelcomeMail } from "../domain/mail";
import { getLogoImgHtml } from "../domain/logo";
import { managerWelcomeTemplate } from "../domain/templates";
import { escapeHtml } from "../../utils/html";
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
} from "./redesign/layout";

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

function composeLegacyManagerWelcomeHtml(opts: ManagerWelcomeMail): string {
  return managerWelcomeTemplate
    .replace(/\{\{logoImg\}\}/g, getLogoImgHtml(opts.logoUrl, opts.gymName))
    .replace(/\{\{userName\}\}/g, opts.userName)
    .replace(/\{\{gymName\}\}/g, opts.gymName)
    .replace(/\{\{serviceStartDate\}\}/g, opts.serviceStartDate)
    .replace(/\{\{freeMonthEndsAt\}\}/g, opts.freeMonthEndsAt)
    .replace(/\{\{loginLink\}\}/g, opts.loginLink)
    .replace(/\{\{year\}\}/g, new Date().getFullYear().toString());
}

const bold = (text: string) => `<b style="color:${DS.text};font-weight:700">${escapeHtml(text)}</b>`;

/**
 * Bienvenida con el diseño del demo (`correos/bienvenida/manager.html`). En vez
 * del bloque "Tu plan" va "Tu cuenta": el backend no tiene el plan ni el precio.
 */
function renderManagerWelcomeHTML(opts: ManagerWelcomeMail, greetingName: string, assets: RedesignAssets): string {
  const gym = opts.gymName.trim();
  const lead = `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">Ya creaste la cuenta del gimnasio. Desde hoy tienes en un mismo lugar las ${bold("ventas")}, los ${bold("clientes")}, las ${bold("clases")}, los ${bold("pagos")} ¡y mucho más!</p>`;
  const hint = `<p class="p" style="margin:0 0 16px;font-family:${FONT_TEXT};font-size:15.5px;line-height:25px;color:#424856">Lo primero que vas a ver al entrar es el chat con la IA. Pídele las cosas como se las pedirías a alguien de tu equipo: que venda un plan, que te diga quién vence esta semana o cómo van las ventas del mes. Antes de guardar algo, siempre te pregunta. Como eres ${bold("Manager")}, ves todo, incluidas las finanzas, las métricas y la configuración. Cuando quieras sumar a tu staff o a tus entrenadores, los invitas desde Equipo.</p>`;
  const cta = `<p class="acts" style="margin:8px 0 24px;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(opts.loginLink)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">Abrir DashCore</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`;
  const box = dataBox(
    `${heading("Tu cuenta", true)}${rowsTable([
      { label: "Gimnasio", value: gym, wrap: true },
      { label: "Rol", value: "Manager" },
      { label: "Correo", value: opts.to, wrap: true },
      ...(isText(opts.trialEndsAt) ? [{ label: "Prueba gratis", value: `Hasta el ${opts.trialEndsAt}` }] : []),
    ])}`,
    "16px 20px 8px",
  );

  return renderRedesignMail(
    {
      subject: managerWelcomeSubject(greetingName, gym),
      preheader: "Esto es lo que vas a encontrar al entrar.",
      greetingName,
      titleHtml: titleHtml(`${gym} ya está en DashCore.`, gym),
      content: lead + hint + cta + box,
      signatureSub: "dashcore.cl",
      footerNote: `Te escribimos porque creaste una cuenta en DashCore con ${opts.to}.`,
    },
    assets,
  );
}

const managerWelcomeSubject = (greetingName: string, gym: string) =>
  `¡Listo, ${greetingName}! ${gym} ya está en DashCore 🎉`;

/**
 * El diseño nuevo sale solo si llega `greetingName`, que el backend manda
 * únicamente a gyms con la UI nueva. Sin él, la plantilla y el asunto de siempre.
 */
export function managerWelcomeMail(
  opts: ManagerWelcomeMail,
  assets: RedesignAssets = MAIL_ASSETS,
): { subject: string; html: string; redesigned: boolean } {
  if (isText(opts.greetingName)) {
    const name = opts.greetingName.trim();
    return {
      redesigned: true,
      subject: managerWelcomeSubject(name, opts.gymName.trim()),
      html: renderManagerWelcomeHTML(opts, name, assets),
    };
  }
  return { redesigned: false, subject: opts.subject, html: composeLegacyManagerWelcomeHtml(opts) };
}
