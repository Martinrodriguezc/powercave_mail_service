import type { ClientAppInvitationMail } from "../../domain/mail";
import { escapeHtml } from "../../../utils/html";
import {
  DS,
  FONT_TEXT,
  FONT_TITLE,
  dataBox,
  heading,
  paragraphs,
  renderRedesignMail,
  rowsTable,
  titleHtml,
  type RedesignAssets,
} from "../redesign/layout";

type Invitation = Omit<ClientAppInvitationMail, "subject">;

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
export const httpUrl = (v: unknown): string | null =>
  typeof v === "string" && /^https?:\/\//i.test(v.trim()) ? v.trim() : null;

const storeLink = (href: string, label: string) =>
  `<a class="lnk" href="${escapeHtml(href)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">${label}</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span>`;

/**
 * Invitación a la App con el diseño del demo (`correos/avisos/invitacion-app.html`),
 * adaptada al acceso de hoy: correo, contraseña temporal y código del gimnasio.
 * Las imágenes van por URL: el envío masivo usa la API batch de Resend, que no
 * admite adjuntos.
 */
const gymOf = (opts: Invitation) => (isText(opts.gymName) ? opts.gymName.trim() : "Tu gimnasio");

export function renderClientAppInvitationHTML(opts: Invitation, assets: RedesignAssets): string {
  const gym = gymOf(opts);
  const address = isText(opts.gymAddress) ? opts.gymAddress.trim() : null;

  const box = dataBox(
    `${heading(`Código de ${gym}`, true)}<div class="spot code" style="font-family:${FONT_TITLE};font-size:32px;line-height:40px;font-weight:500;letter-spacing:.16em;color:${DS.text};padding-top:4px">${escapeHtml(opts.gymSlug)}</div>
        <div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3};padding:4px 0 10px">Lo pide la app al entrar</div>
        ${rowsTable([
          { label: "Contraseña temporal", value: opts.tempPassword },
          { label: "Gimnasio", value: address ? `${gym} · ${address}` : gym, wrap: true },
          { label: "Tu correo", value: opts.to, wrap: true },
        ])}`,
    "16px 20px 8px",
  );

  const appStore = httpUrl(opts.appStoreLink);
  const googlePlay = httpUrl(opts.googlePlayLink);
  const stores = [appStore && storeLink(appStore, "Descargar en App Store"), googlePlay && storeLink(googlePlay, "Google Play")]
    .filter(Boolean)
    .join(`<span style="color:${DS.text3}">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`);

  return renderRedesignMail(
    {
      subject: invitationSubject(opts),
      preheader: `Descarga la app y entra con este correo, tu contraseña temporal y el código de ${gym}.`,
      greetingName: isText(opts.greetingName) ? opts.greetingName.trim() : "socio",
      titleHtml: titleHtml(`${gym} te invitó a la App DashCore.`, gym),
      content:
        paragraphs(
          `Con la app entras al gimnasio con tu QR, revisas tu plan y mucho más.\nDescárgala y entra con este correo, la contraseña temporal y el código de ${gym}. La app te pedirá crear tu propia contraseña.`,
          false,
        ) +
        box +
        (stores
          ? `<p class="acts" style="margin:24px 0 0;font-family:${FONT_TEXT};font-size:15px;line-height:22px">${stores}</p>`
          : ""),
      signatureSub: "App DashCore",
      footerNote: `Te escribimos porque ${gym} te registró con este correo para invitarte a la App DashCore.`,
    },
    assets,
  );
}

export const invitationSubject = (opts: Invitation) =>
  isText(opts.greetingName)
    ? `¡${opts.greetingName.trim()}, ${gymOf(opts)} te invitó a la App DashCore! 📲`
    : `¡${gymOf(opts)} te invitó a la App DashCore! 📲`;
