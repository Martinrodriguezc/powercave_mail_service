import {
  TrainerAccountExistsMail,
  TrainerActivationMail,
  TrainerEmailVerificationMail,
  TrainerInvitationMail,
  TrainerWelcomeMail,
} from "../domain/mail";
import { trainerAccountExistsTemplate } from "../domain/templates";
import { sendMail } from "./mail";
import type { MailContext } from "./mailLog";
import { trainerActivationMail, trainerInvitationMail, trainerVerificationMail, trainerWelcomeMail } from "./trainerMails/trainerMails";

// Ninguno interpola gymName ni logoImg: el entrenador no pertenece a un
// gimnasio y la cabecera lleva la marca de la plataforma.
export const sendTrainerEmailVerificationEmail = async (
  opts: TrainerEmailVerificationMail,
  ctx: MailContext,
): Promise<void> => {
  const mail = trainerVerificationMail(opts);
  await sendMail(
    { to: opts.to, subject: mail.subject, html: mail.html },
    { log: { context: ctx, mailType: "trainer_email_verification" } },
  );
};

export const sendTrainerWelcomeEmail = async (opts: TrainerWelcomeMail, ctx: MailContext): Promise<void> => {
  const mail = trainerWelcomeMail(opts);
  await sendMail(
    { to: opts.to, subject: mail.subject, html: mail.html },
    { log: { context: ctx, mailType: "trainer_welcome" } },
  );
};
export const sendTrainerAccountExistsEmail = async (
  opts: TrainerAccountExistsMail,
  ctx: MailContext,
): Promise<void> => {
  let html = trainerAccountExistsTemplate;
  html = html.replace(/\{\{loginLink\}\}/g, opts.loginLink);
  html = html.replace(/\{\{year\}\}/g, new Date().getFullYear().toString());

  await sendMail(
    { to: opts.to, subject: opts.subject, html },
    { log: { context: ctx, mailType: "trainer_account_exists" } },
  );
};

export const sendTrainerInvitationEmail = async (
  opts: TrainerInvitationMail,
  ctx: MailContext,
): Promise<void> => {
  const mail = trainerInvitationMail(opts);
  await sendMail(
    { to: opts.to, subject: mail.subject, html: mail.html },
    { log: { context: ctx, mailType: "trainer_invitation" } },
  );
};

export const sendTrainerActivationEmail = async (
  opts: TrainerActivationMail,
  ctx: MailContext,
): Promise<void> => {
  const mail = trainerActivationMail(opts);
  await sendMail(
    { to: opts.to, subject: mail.subject, html: mail.html },
    // Misma categoría en el registro: es la invitación de quien aún no tiene contraseña.
    { log: { context: ctx, mailType: "trainer_invitation" } },
  );
};
