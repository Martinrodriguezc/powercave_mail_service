import type { TrainerActivationMail, TrainerEmailVerificationMail, TrainerInvitationMail, TrainerWelcomeMail } from "../../domain/mail";
import { trainerEmailVerificationTemplate, trainerInvitationTemplate } from "../../domain/templates";
import { escapeHtml } from "../../../utils/html";
import {
  DS,
  FONT_TEXT,
  MAIL_ASSETS,
  ctaLink,
  dataBox,
  expiresIn,
  heading,
  paragraphs,
  renderRedesignMail,
  rowsTable,
  titleHtml,
  type RedesignAssets,
} from "../redesign/layout";

type MailResult = { subject: string; html: string; redesigned: boolean };

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const SIGNATURE = "App Trainer";
const FALLBACK_NAME = "entrenador";

const bold = (text: string) => `<b style="color:${DS.text};font-weight:700">${escapeHtml(text)}</b>`;
const secondary = (text: string) =>
  `<p class="p" style="margin:0 0 16px;font-family:${FONT_TEXT};font-size:15.5px;line-height:25px;color:#424856">${escapeHtml(text)}</p>`;
const lead = (html: string) =>
  `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">${html}</p>`;

const yearOf = () => new Date().getFullYear().toString();

/** Verificación con el enlace de siempre (`correos/cuenta/verificacion-entrenador.html`, sin el código). */
export function trainerVerificationMail(opts: TrainerEmailVerificationMail, assets: RedesignAssets = MAIL_ASSETS): MailResult {
  if (!isText(opts.greetingName)) {
    return {
      redesigned: false,
      subject: opts.subject,
      html: trainerEmailVerificationTemplate
        .replace(/\{\{userName\}\}/g, opts.userName)
        .replace(/\{\{verificationLink\}\}/g, opts.verificationLink)
        .replace(/\{\{year\}\}/g, yearOf()),
    };
  }
  const name = opts.greetingName.trim();
  const subject = `¡${name}, confirma tu correo! 🔐`;
  const expires = expiresIn(opts.expiresInMinutes);
  const rows = [{ label: "Cuenta", value: opts.to, wrap: true }, ...(expires ? [{ label: "Vence", value: expires }] : [])];
  return {
    redesigned: true,
    subject,
    html: renderRedesignMail(
      {
        subject,
        preheader: `Entra al enlace para terminar de crear tu cuenta en la App Trainer.${expires ? ` Vence ${expires.toLowerCase()}.` : ""}`,
        greetingName: name,
        titleHtml: titleHtml("Confirma tu correo.", "correo"),
        content:
          paragraphs(
            "Entra al enlace para terminar de crear tu cuenta en la App Trainer.\nSi no estás creando una cuenta, no hagas nada: sin este enlace nadie puede usar tu correo.",
            false,
          ) +
          dataBox(`${heading("Tu solicitud", true)}${rowsTable(rows)}`, "16px 20px 8px") +
          ctaLink(opts.verificationLink, "Confirmar mi correo"),
        signatureSub: SIGNATURE,
        brandSuffix: "Trainer",
        footerNote: "Te escribimos porque alguien está creando una cuenta en la App Trainer con este correo.",
      },
      assets,
    ),
  };
}

/**
 * Bienvenida al terminar de crear la cuenta (`correos/bienvenida/trainer.html`).
 * Todavía sin gimnasio: no lo nombra. Es nueva, así que no tiene plantilla anterior.
 */
export function trainerWelcomeMail(opts: TrainerWelcomeMail, assets: RedesignAssets = MAIL_ASSETS): MailResult {
  const name = isText(opts.greetingName) ? opts.greetingName.trim() : FALLBACK_NAME;
  const subject = `¡Todo listo, ${name}! Tu App Trainer ya está conectada 💪`;
  return {
    redesigned: true,
    subject,
    html: renderRedesignMail(
      {
        subject,
        preheader: "Tus clases, la asistencia y las fichas de tus alumnos, en el teléfono.",
        greetingName: name,
        titleHtml: titleHtml("Tu cuenta de entrenador quedó lista.", "entrenador"),
        content:
          lead(
            `Ya puedes entrar a la App Trainer cuando quieras. Desde ahí ves ${bold("tus clases de la semana")}, tomas ${bold("asistencia")}, revisas ${bold("las fichas de tus alumnos")} ¡y mucho más!`,
          ) +
          secondary(
            "Cuando un gimnasio te sume a su equipo, te llega la invitación a la app y sus clases aparecen en tu calendario sin que nadie te avise.",
          ) +
          ctaLink(opts.loginLink, "Abrir la App Trainer") +
          dataBox(
            `${heading("Tu cuenta", true)}${rowsTable([
              { label: "Rol", value: "Entrenador" },
              { label: "Correo", value: opts.to, wrap: true },
            ])}`,
            "16px 20px 8px",
          ),
        signatureSub: SIGNATURE,
        brandSuffix: "Trainer",
        footerNote: "Te escribimos porque terminaste de crear tu cuenta de entrenador en la App Trainer.",
      },
      assets,
    ),
  };
}

/** Un gimnasio sumó al entrenador (`correos/invitacion/trainer.html`). Ya tiene cuenta: acepta en la app. */
export function trainerInvitationMail(opts: TrainerInvitationMail, assets: RedesignAssets = MAIL_ASSETS): MailResult {
  if (!isText(opts.greetingName)) {
    return {
      redesigned: false,
      subject: opts.subject,
      html: trainerInvitationTemplate
        .replace(/\{\{gymName\}\}/g, opts.gymName)
        .replace(/\{\{loginLink\}\}/g, opts.loginLink)
        .replace(/\{\{year\}\}/g, yearOf()),
    };
  }
  const name = opts.greetingName.trim();
  const gym = opts.gymName.trim();
  const inviter = isText(opts.inviterName) ? opts.inviterName.trim() : null;
  const address = isText(opts.gymAddress) ? opts.gymAddress.trim() : null;
  const subject = `¡${name}, ${gym} te invitó a la App Trainer! 💪`;
  return {
    redesigned: true,
    subject,
    html: renderRedesignMail(
      {
        subject,
        preheader: `${inviter ?? gym} te sumó como entrenador. Entra a la App Trainer y acepta la invitación.`,
        greetingName: name,
        titleHtml: titleHtml(`Te invitaron como entrenador a ${gym}.`, gym),
        content:
          lead(
            `${bold(inviter ?? gym)} te sumó como ${bold("entrenador")}. En la App Trainer vas a ver ${bold("tus clases")}, ${bold("tomar asistencia")}, revisar ${bold("las fichas de tus alumnos")} ¡y mucho más!`,
          ) +
          secondary(`Entra a la App Trainer y acepta la invitación para ver las clases de ${gym}.`) +
          dataBox(
            `${heading("Tu invitación", true)}${rowsTable([
              { label: "Gimnasio", value: address ? `${gym} · ${address}` : gym, wrap: true },
              { label: "Rol", value: "Entrenador" },
              ...(inviter ? [{ label: "Te invitó", value: inviter, wrap: true }] : []),
            ])}`,
            "16px 20px 8px",
          ) +
          ctaLink(opts.loginLink, "Ver la invitación"),
        signatureSub: SIGNATURE,
        brandSuffix: "Trainer",
        footerNote: `Te escribimos porque ${inviter ?? gym} te invitó como entrenador a ${gym} en DashCore.`,
      },
      assets,
    ),
  };
}

/**
 * Un gimnasio creó la cuenta del entrenador: elige su contraseña y ya está en el
 * equipo. Lleva al portal web, porque la App Trainer todavía no se publica.
 */
export function trainerActivationMail(opts: TrainerActivationMail, assets: RedesignAssets = MAIL_ASSETS): MailResult {
  const name = isText(opts.greetingName) ? opts.greetingName.trim() : FALLBACK_NAME;
  const gym = opts.gymName.trim();
  const inviter = isText(opts.inviterName) ? opts.inviterName.trim() : null;
  const address = isText(opts.gymAddress) ? opts.gymAddress.trim() : null;
  // A quien ya tenía la cuenta abierta le falta aceptar: todavía no está en el equipo.
  const verb = opts.mustAccept ? "te invitó" : "te sumó";
  const subject = `¡${name}, ${gym} ${verb} a su equipo! 💪`;
  const next = opts.mustAccept
    ? `Elige tu contraseña, entra y acepta la invitación de ${gym}.`
    : "Elige tu contraseña para entrar.";
  return {
    redesigned: true,
    subject,
    html: renderRedesignMail(
      {
        subject,
        preheader: `${inviter ?? gym} ${verb} como entrenador. ${next}`,
        greetingName: name,
        titleHtml: titleHtml(`${gym} ${verb} a su equipo.`, gym),
        content:
          lead(
            `${bold(inviter ?? gym)} ${verb} como ${bold("entrenador")}. En tu portal de DashCore vas a ver ${bold("tus clases")}, ${bold("tu agenda")} y ${bold("tus alumnos")}.`,
          ) +
          secondary(next) +
          ctaLink(opts.activationLink, "Crear mi contraseña") +
          dataBox(
            `${heading("Tu cuenta", true)}${rowsTable([
              { label: "Gimnasio", value: address ? `${gym} · ${address}` : gym, wrap: true },
              { label: "Rol", value: "Entrenador" },
              { label: "Correo", value: opts.to, wrap: true },
              { label: "El link vence", value: "En 7 días" },
            ])}`,
            "16px 20px 8px",
          ),
        signatureSub: "dashcore.cl",
        brandSuffix: "Trainer",
        footerNote: `Te escribimos porque ${inviter ?? gym} ${verb} como entrenador a ${gym} en DashCore. Si no trabajas ahí, ignora este correo.`,
      },
      assets,
    ),
  };
}
