import type { ManagerEmailVerificationMail } from "../../domain/mail";
import { escapeHtml } from "../../../utils/html";
import {
  DS,
  FONT_TEXT,
  FONT_TITLE,
  MAIL_ASSETS,
  dataBox,
  expiresIn,
  heading,
  paragraphs,
  renderRedesignMail,
  rowsTable,
  titleHtml,
  type RedesignAssets,
} from "../redesign/layout";

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** "482 913": de a tres, como el demo, para leerlo y copiarlo sin perderse. */
const grouped = (code: string) => code.replace(/^(\d{3})(\d{3})$/, "$1 $2");

/**
 * Código para confirmar el correo al crear una cuenta en DashCore
 * (`correos/cuenta/verificacion-manager.html`). Es nuevo: siempre el diseño nuevo.
 */
export function managerVerificationMail(
  opts: ManagerEmailVerificationMail,
  assets: RedesignAssets = MAIL_ASSETS,
): { subject: string; html: string } {
  const name = isText(opts.greetingName) ? opts.greetingName.trim() : "equipo";
  const subject = `¡${name}, tu código es ${opts.code}! 🔐`;
  const expires = expiresIn(opts.expiresInMinutes);
  const code =
    `<div class="spot otp" style="font-family:${FONT_TITLE};font-size:44px;line-height:52px;font-weight:500;letter-spacing:.14em;color:${DS.text};white-space:nowrap;font-variant-numeric:tabular-nums;padding-top:4px">${escapeHtml(grouped(opts.code))}</div>` +
    `<div style="font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3};padding:4px 0 10px">Escríbelo en la pantalla de DashCore</div>`;
  const rows = [{ label: "Cuenta", value: opts.to, wrap: true }, ...(expires ? [{ label: "Vence", value: expires }] : [])];

  return {
    subject,
    html: renderRedesignMail(
      {
        subject,
        preheader: `Escríbelo en DashCore para terminar de crear tu cuenta.${expires ? ` Vence ${expires.toLowerCase()}.` : ""}`,
        greetingName: name,
        titleHtml: titleHtml("Confirma tu correo.", "correo"),
        content:
          paragraphs(
            "Escribe este código en DashCore para terminar de crear tu cuenta.\nSi no estás creando una cuenta, no hagas nada: sin este código nadie puede usar tu correo.",
            false,
          ) + dataBox(`${heading("Tu código", true)}${code}${rowsTable(rows)}`, "16px 20px 8px"),
        signatureSub: "dashcore.cl",
        footerNote: "Te escribimos porque alguien está creando una cuenta en DashCore con este correo.",
      },
      assets,
    ),
  };
}
