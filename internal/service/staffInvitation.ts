import { StaffInvitationMail } from "../domain/mail";
import { getLogoImgHtml } from "../domain/logo";
import { staffInvitationTemplate } from "../domain/templates";
import { escapeHtml } from "../../utils/html";
import { sendMail } from "./mail";
import type { MailContext } from "./mailLog";

function headline(inviterName: string | null, gymName: string | null): string {
  if (inviterName && gymName)
    return `${inviterName} te invitó al equipo de ${gymName}.`;
  if (inviterName) return `${inviterName} te invitó a su equipo en DashCore.`;
  if (gymName) return `Te invitaron al equipo de ${gymName}.`;
  return "Te invitaron a un equipo en DashCore.";
}

export function composeStaffInvitationHtml(opts: StaffInvitationMail): string {
  const gymName = opts.gymName ? escapeHtml(opts.gymName) : null;
  const inviterName = opts.inviterName ? escapeHtml(opts.inviterName) : null;
  const values: Record<string, string> = {
    logoImg: getLogoImgHtml(opts.logoUrl, opts.gymName),
    gymTitle: gymName ?? "DashCore",
    headline: headline(inviterName, gymName),
    inviteLink: escapeHtml(opts.inviteLink),
    year: new Date().getFullYear().toString(),
  };
  return staffInvitationTemplate.replace(
    /\{\{(\w+)\}\}/g,
    (match, key: string) => values[key] ?? match,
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
      logoUrl: opts.logoUrl ?? undefined,
      gymName: opts.gymName ?? undefined,
    },
    { log: { context: ctx, mailType: "staff_invitation" } },
  );
};
