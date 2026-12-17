import { StaffWelcomeMail } from "../domain/mail";
import { getLogoImgHtml } from "../domain/logo";
import { staffWelcomeTemplate } from "../domain/templates";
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

function composeLegacyStaffWelcomeHtml(opts: StaffWelcomeMail): string {
  return staffWelcomeTemplate
    .replace(/\{\{logoImg\}\}/g, getLogoImgHtml(opts.logoUrl, opts.gymName))
    .replace(/\{\{userName\}\}/g, opts.userName)
    .replace(/\{\{gymName\}\}/g, opts.gymName)
    .replace(/\{\{loginLink\}\}/g, opts.loginLink)
    .replace(/\{\{year\}\}/g, new Date().getFullYear().toString());
}

const bold = (text: string) => `<b style="color:${DS.text};font-weight:700">${escapeHtml(text)}</b>`;

/** Bienvenida con el diseño del demo (`correos/bienvenida/staff.html`). */
function renderStaffWelcomeHTML(opts: StaffWelcomeMail, greetingName: string, assets: RedesignAssets): string {
  const gym = opts.gymName.trim();
  const lead = `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">Ya creaste tu contraseña, así que entras a DashCore cuando quieras. Desde ahí vas a ${bold("registrar los ingresos")} de los clientes, ${bold("vender planes")} y productos de la tienda, revisar ${bold("tus turnos")} ¡y mucho más!</p>`;
  const hint = `<p class="p" style="margin:0 0 16px;font-family:${FONT_TEXT};font-size:15.5px;line-height:25px;color:#424856">Si no encuentras algo, pregúntale a la IA en el inicio. Te lleva a la pantalla correcta o lo hace contigo.</p>`;
  const cta = `<p class="acts" style="margin:8px 0 24px;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(opts.loginLink)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">Abrir DashCore</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`;
  const box = dataBox(
    `${heading("Tu cuenta", true)}${rowsTable([
      { label: "Gimnasio", value: gym, wrap: true },
      { label: "Rol", value: "Staff" },
      { label: "Correo", value: opts.to, wrap: true },
    ])}`,
    "16px 20px 8px",
  );

  return renderRedesignMail(
    {
      subject: staffWelcomeSubject(greetingName),
      preheader: `Ya puedes entrar a DashCore y empezar a trabajar con el equipo de ${gym}.`,
      greetingName,
      titleHtml: titleHtml(`Tu cuenta de Staff en ${gym} quedó lista.`, gym),
      content: lead + hint + cta + box,
      signatureSub: "dashcore.cl",
      footerNote: `Te escribimos porque terminaste de crear tu cuenta de Staff en ${gym}.`,
    },
    assets,
  );
}

const staffWelcomeSubject = (greetingName: string) =>
  `¡Todo listo, ${greetingName}! Tu cuenta de Staff ya está activa 🎉`;

/**
 * El diseño nuevo sale solo si llega `greetingName`, que el backend manda
 * únicamente a gyms con la UI nueva. Sin él, la plantilla y el asunto de siempre.
 */
export function staffWelcomeMail(
  opts: StaffWelcomeMail,
  assets: RedesignAssets = MAIL_ASSETS,
): { subject: string; html: string; redesigned: boolean } {
  if (isText(opts.greetingName)) {
    const name = opts.greetingName.trim();
    return { redesigned: true, subject: staffWelcomeSubject(name), html: renderStaffWelcomeHTML(opts, name, assets) };
  }
  return { redesigned: false, subject: opts.subject, html: composeLegacyStaffWelcomeHtml(opts) };
}
