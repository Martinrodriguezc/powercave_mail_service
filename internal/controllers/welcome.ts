import { Router } from "express";
import {
  sendClientWelcomeEmail,
  sendManagerWelcomeEmail,
  sendStaffInvitationEmail, staffInvitationSubject,
  sendStaffWelcomeEmail,
} from "../service";
import { requireApiKey } from "../middleware.ts/apiKeyAuth";
import { respondIfDailyLimitReached } from "./limitResponse";
import { resolveMailContext } from "../service/mailLog";
import { createServiceLogger } from "../../utils/logger";

const router = Router();
const logger = createServiceLogger("welcome");

router.post("/send_manager_welcome", requireApiKey, async (req, res) => {
  const {
    to,
    userName,
    gymName,
    serviceStartDate,
    freeMonthEndsAt,
    trialEndsAt,
    loginLink,
    logoUrl,
    greetingName,
  } = req.body;

  if (
    !to ||
    !userName ||
    !gymName ||
    !serviceStartDate ||
    !freeMonthEndsAt ||
    !loginLink
  ) {
    return res.status(400).json({
      message:
        "Missing required fields: to, userName, gymName, serviceStartDate, freeMonthEndsAt, loginLink",
    });
  }

  try {
    const subject = `Bienvenido a ${gymName}`;
    await sendManagerWelcomeEmail({
      to,
      subject,
      userName,
      gymName,
      serviceStartDate,
      freeMonthEndsAt,
      trialEndsAt: typeof trialEndsAt === "string" ? trialEndsAt : null,
      loginLink,
      logoUrl: logoUrl ?? null,
      greetingName: typeof greetingName === "string" ? greetingName : null,
    }, resolveMailContext(req.body));

    logger.success("Manager welcome email sent", { email: to });
    res.status(200).json({ message: "Manager welcome email sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending manager welcome email", error, { email: to });
    res.status(500).json({
      message: "Error sending manager welcome email",
      error: error?.message,
    });
  }
});

router.post("/send_staff_welcome", requireApiKey, async (req, res) => {
  const { to, userName, greetingName, gymName, loginLink, logoUrl } = req.body;

  if (!to || !userName || !gymName || !loginLink) {
    return res.status(400).json({
      message: "Missing required fields: to, userName, gymName, loginLink",
    });
  }

  try {
    const subject = `Bienvenido a ${gymName}`;
    await sendStaffWelcomeEmail({
      to,
      subject,
      userName,
      greetingName: greetingName ?? null,
      gymName,
      loginLink,
      logoUrl: logoUrl ?? null,
    }, resolveMailContext(req.body));

    logger.success("Staff welcome email sent", { email: to });
    res.status(200).json({ message: "Staff welcome email sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending staff welcome email", error, { email: to });
    res.status(500).json({
      message: "Error sending staff welcome email",
      error: error?.message,
    });
  }
});

router.post("/send_client_welcome", requireApiKey, async (req, res) => {
  const { to, gymName, greetingName, planName, endDate, payInApp } = req.body;

  if (!to || !gymName) {
    return res.status(400).json({ message: "Missing required fields: to, gymName" });
  }

  try {
    await sendClientWelcomeEmail({
      to,
      subject: "",
      gymName,
      greetingName: greetingName ?? null,
      planName: planName ?? null,
      endDate: endDate ?? null,
      payInApp: payInApp === true,
      ...(typeof req.body.locale === "string" && { locale: req.body.locale }),
    }, resolveMailContext(req.body));

    logger.success("Client welcome email sent", { email: to });
    res.status(200).json({ message: "Client welcome email sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending client welcome email", error, { email: to });
    res.status(500).json({ message: "Error sending client welcome email", error: error?.message });
  }
});

router.post("/send_staff_invitation", requireApiKey, async (req, res) => {
  const { to, greetingName, inviteLink, gymName, inviterName } = req.body;

  if (!to || !inviteLink) {
    return res.status(400).json({
      message: "Missing required fields: to, inviteLink",
    });
  }

  try {
    await sendStaffInvitationEmail({
      to,
      subject: staffInvitationSubject({ to, subject: "", greetingName, gymName, inviteLink, inviterName: null }),
      greetingName: greetingName ?? null,
      inviteLink,
      gymName: gymName ?? null,
      inviterName: inviterName ?? null,
    }, resolveMailContext(req.body));

    logger.success("Staff invitation email sent", { email: to });
    res.status(200).json({ message: "Staff invitation email sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending staff invitation email", error, { email: to });
    res.status(500).json({
      message: "Error sending staff invitation email",
      error: error?.message,
    });
  }
});

export default router;
