import { ManagerWelcomeMail, StaffWelcomeMail } from "../domain/mail";
import { managerWelcomeMail } from "./managerWelcome";
import { staffWelcomeMail } from "./staffWelcome";
import { sendMail } from "./mail";
import type { MailContext } from "./mailLog";

export const sendManagerWelcomeEmail = async (
  opts: ManagerWelcomeMail,
  ctx: MailContext,
): Promise<void> => {
  const mail = managerWelcomeMail(opts);
  await sendMail(
    {
      to: opts.to,
      subject: mail.subject,
      html: mail.html,
      // El diseño nuevo no lleva el logo del gimnasio: el adjunto quedaría colgando.
      logoUrl: mail.redesigned ? undefined : (opts.logoUrl ?? undefined),
      gymName: opts.gymName,
    },
    { log: { context: ctx, mailType: "manager_welcome", clientName: opts.userName } },
  );
};

export const sendStaffWelcomeEmail = async (
  opts: StaffWelcomeMail,
  ctx: MailContext,
): Promise<void> => {
  const mail = staffWelcomeMail(opts);
  await sendMail(
    {
      to: opts.to,
      subject: mail.subject,
      html: mail.html,
      // El diseño nuevo no lleva el logo del gimnasio: el adjunto quedaría colgando.
      logoUrl: mail.redesigned ? undefined : (opts.logoUrl ?? undefined),
      gymName: opts.gymName,
    },
    { log: { context: ctx, mailType: "staff_welcome", clientName: opts.userName } },
  );
};
