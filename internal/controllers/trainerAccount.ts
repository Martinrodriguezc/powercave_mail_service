import { Router } from "express";
import {
  sendTrainerAccountExistsEmail,
  sendTrainerActivationEmail,
  sendTrainerEmailVerificationEmail,
  sendTrainerInvitationEmail,
  sendTrainerWelcomeEmail,
} from "../service";
import { requireApiKey } from "../middleware.ts/apiKeyAuth";
import { respondIfDailyLimitReached } from "./limitResponse";
import { resolveMailContext } from "../service/mailLog";
import { createServiceLogger } from "../../utils/logger";

const router = Router();
const logger = createServiceLogger("trainerAccount");

router.post(
  "/send_trainer_email_verification",
  requireApiKey,
  async (req, res) => {
    const { to, userName, verificationLink, subject, greetingName, expiresInMinutes } = req.body;

    // userName puede venir vacío: el reenvío lo manda así cuando no hay nombre.
    if (!to || !verificationLink) {
      return res.status(400).json({
        message: "Missing required fields: to, verificationLink",
      });
    }

    try {
      await sendTrainerEmailVerificationEmail({
        to,
        userName: typeof userName === "string" ? userName : "",
        verificationLink,
        subject: subject || "Verifica tu correo | Dashcore",
        greetingName: greetingName ?? null,
        expiresInMinutes: typeof expiresInMinutes === "number" ? expiresInMinutes : null,
      }, resolveMailContext(req.body));

      logger.success("Trainer email verification sent", { email: to });
      res
        .status(200)
        .json({ message: "Trainer email verification sent successfully" });
    } catch (error: any) {
      if (respondIfDailyLimitReached(res, error)) return;

      logger.error("Error sending trainer email verification", error, {
        email: to,
      });
      res.status(500).json({
        message: "Error sending trainer email verification",
        error: error?.message,
      });
    }
  },
);

router.post("/send_trainer_account_exists", requireApiKey, async (req, res) => {
  const { to, loginLink, subject } = req.body;

  if (!to || !loginLink) {
    return res.status(400).json({
      message: "Missing required fields: to, loginLink",
    });
  }

  try {
    await sendTrainerAccountExistsEmail({
      to,
      loginLink,
      subject: subject || "Ya tienes una cuenta | Dashcore",
    }, resolveMailContext(req.body));

    logger.success("Trainer account exists notice sent", { email: to });
    res
      .status(200)
      .json({ message: "Trainer account exists notice sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending trainer account exists notice", error, {
      email: to,
    });
    res.status(500).json({
      message: "Error sending trainer account exists notice",
      error: error?.message,
    });
  }
});

router.post("/send_trainer_invitation", requireApiKey, async (req, res) => {
  const { to, gymName, loginLink, subject, greetingName, inviterName, gymAddress } = req.body;

  if (!to || !gymName || !loginLink) {
    return res.status(400).json({
      message: "Missing required fields: to, gymName, loginLink",
    });
  }

  try {
    await sendTrainerInvitationEmail({
      to,
      gymName,
      loginLink,
      subject: subject || `${gymName} te invitó a su equipo | Dashcore`,
      greetingName: greetingName ?? null,
      inviterName: inviterName ?? null,
      gymAddress: gymAddress ?? null,
    }, resolveMailContext(req.body));

    logger.success("Trainer invitation sent", { email: to });
    res.status(200).json({ message: "Trainer invitation sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending trainer invitation", error, { email: to });
    res.status(500).json({
      message: "Error sending trainer invitation",
      error: error?.message,
    });
  }
});

router.post("/send_trainer_welcome", requireApiKey, async (req, res) => {
  const { to, greetingName, loginLink } = req.body;

  if (!to || !loginLink) {
    return res.status(400).json({
      message: "Missing required fields: to, loginLink",
    });
  }

  try {
    await sendTrainerWelcomeEmail(
      { to, subject: "", greetingName: greetingName ?? null, loginLink },
      resolveMailContext(req.body),
    );

    logger.success("Trainer welcome sent", { email: to });
    res.status(200).json({ message: "Trainer welcome sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending trainer welcome", error, { email: to });
    res.status(500).json({
      message: "Error sending trainer welcome",
      error: error?.message,
    });
  }
});

router.post("/send_trainer_activation", requireApiKey, async (req, res) => {
  const { to, gymName, activationLink, greetingName, inviterName, gymAddress, mustAccept } = req.body;

  if (!to || !gymName || !activationLink) {
    return res.status(400).json({
      message: "Missing required fields: to, gymName, activationLink",
    });
  }

  try {
    await sendTrainerActivationEmail({
      to,
      subject: "",
      gymName,
      activationLink,
      greetingName: greetingName ?? null,
      inviterName: inviterName ?? null,
      gymAddress: gymAddress ?? null,
      mustAccept: mustAccept === true,
    }, resolveMailContext(req.body));

    logger.success("Trainer activation sent", { email: to });
    res.status(200).json({ message: "Trainer activation sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending trainer activation", error, { email: to });
    res.status(500).json({
      message: "Error sending trainer activation",
      error: error?.message,
    });
  }
});

export default router;
