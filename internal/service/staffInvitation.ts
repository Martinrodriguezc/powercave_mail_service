import { StaffInvitationMail } from "../domain/mail";
import { escapeHtml } from "../../utils/html";
import { sendMail } from "./mail";
import type { MailContext } from "./mailLog";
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
} from "./redesign/layout";

/**
 * Invitación al equipo con el diseño del demo (`correos/invitacion/staff.html`).
 * Solo la reciben los gimnasios con la UI nueva: el backend manda la invitación
 * únicamente a ellos, así que no hay plantilla anterior de respaldo.
 */

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const clean = (v: unknown) => (isText(v) ? v.trim() : null);

const lead = (html: string) =>
  `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">${html}</p>`;
const p = (text: string) =>
  `<p class="p" style="margin:0 0 16px;font-family:${FONT_TEXT};font-size:15.5px;line-height:25px;color:#424856">${escapeHtml(text)}</p>`;
const bold = (text: string) => `<b style="color:${DS.text};font-weight:700">${escapeHtml(text)}</b>`;

const joinPhrase = (gym: string | null) => (gym ? `al equipo de ${gym}` : "a un equipo en DashCore");

export const staffInvitationSubject = (opts: StaffInvitationMail): string => {
  const name = clean(opts.greetingName);
  const phrase = `te invitaron ${joinPhrase(clean(opts.gymName))}`;
  return name ? `¡${name}, ${phrase}! 🙌` : `¡${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}! 🙌`;
};

export function composeStaffInvitationHtml(opts: StaffInvitationMail, assets: RedesignAssets = MAIL_ASSETS): string {
  const gym = clean(opts.gymName);
  const inviter = clean(opts.inviterName);

  const intro = inviter
    ? `${bold(inviter)} te sumó como ${bold("Staff")} en DashCore, la plataforma con la que el gimnasio lleva su día a día.`
    : `Te sumaron como ${bold("Staff")} en DashCore, la plataforma con la que el gimnasio lleva su día a día.`;

  const rows: Row[] = [];
  if (gym) rows.push({ label: "Gimnasio", value: gym, wrap: true });
  rows.push({ label: "Rol", value: "Staff" });
  if (inviter) rows.push({ label: "Te invitó", value: inviter, wrap: true });

  const box = dataBox(
    `${heading("Tu invitación", true)}<div class="spot" style="font-family:${FONT_TITLE};font-size:27px;line-height:33px;font-weight:400;letter-spacing:-.02em;color:${DS.text};padding-top:4px;word-break:break-all">${escapeHtml(opts.to)}</div>
        <div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3};padding:4px 0 10px">Con este correo entras a DashCore</div>
        ${rowsTable(rows)}`,
    "16px 20px 8px",
  );

  const cta = `<p class="acts" style="margin:24px 0 0;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(opts.inviteLink)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">Crear mi contraseña</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`;

  const title = gym ? `Te invitaron al equipo de ${gym}.` : "Te invitaron a un equipo en DashCore.";

  return renderRedesignMail(
    {
      subject: staffInvitationSubject(opts),
      preheader: `${inviter ? `${inviter} te sumó` : "Te sumaron"} como Staff. Crea tu contraseña y entra a DashCore.`,
      greetingName: clean(opts.greetingName) ?? "equipo",
      titleHtml: gym ? titleHtml(title, gym) : escapeHtml(title),
      content:
        lead(intro) +
        p("Para entrar solo te falta la contraseña. Tu correo ya está listo: la escribes dos veces y quedas dentro. El link dura 7 días.") +
        box +
        cta,
      signatureSub: "dashcore.cl",
      footerNote: inviter
        ? `Te escribimos porque ${inviter} te invitó ${joinPhrase(gym)} en DashCore.`
        : `Te escribimos porque te invitaron ${gym ? `al equipo de ${gym} en DashCore` : "a un equipo en DashCore"}.`,
    },
    assets,
  );
}

export const sendStaffInvitationEmail = async (
  opts: StaffInvitationMail,
  ctx: MailContext,
): Promise<void> => {
  await sendMail(
    {
      to: opts.to,
      subject: opts.subject,
      html: composeStaffInvitationHtml(opts),
    },
    { log: { context: ctx, mailType: "staff_invitation" } },
  );
};
