import { Router } from "express";
import {
  sendPasswordResetEmail,
  sendPlatformUserCredentialsEmail,
  sendClientAppInvitationEmail,
  sendClientAppInvitationsBulk,
  sendClientPasswordResetEmail,
  sendManagerEmailVerificationEmail,
  sendAthleteAppInvitationEmail,
  sendAthletePasswordResetEmail,
} from "../service";
import { requireApiKey } from "../middleware.ts/apiKeyAuth";
import { respondIfDailyLimitReached } from "./limitResponse";
import { resolveMailContext } from "../service/mailLog";
import { createServiceLogger } from "../../utils/logger";

const router = Router();
const logger = createServiceLogger("credentials");

// El servicio parte la lista en llamadas batch de 100; este tope solo acota
// el tamano de una request para que no quede colgada indefinidamente.
const MAX_INVITATIONS_PER_REQUEST = 500;

router.post("/send_password_reset", requireApiKey, async (req, res) => {
  const { to, resetLink, subject, gymName, logoUrl, greetingName, product, expiresAt, expiresInMinutes, gymTimezone } =
    req.body;

  if (!to || !resetLink) {
    return res.status(400).json({
      message: "Missing required fields: to, resetLink",
    });
  }

  try {
    await sendPasswordResetEmail({
      to,
      resetLink,
      subject:
        subject || `Restablece tu contraseña${gymName ? ` | ${gymName}` : ""}`,
      gymName,
      logoUrl: logoUrl ?? null,
      greetingName: greetingName ?? null,
      product: product === "trainer" || product === "panel" ? product : null,
      expiresAt: expiresAt ?? null,
      expiresInMinutes: expiresInMinutes ?? null,
      gymTimezone: gymTimezone ?? null,
    }, resolveMailContext(req.body));

    logger.success("Password reset email sent", { email: to });
    res.status(200).json({ message: "Password reset email sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending password reset email", error, { email: to });
    res.status(500).json({
      message: "Error sending password reset email",
      error: error?.message,
    });
  }
});

router.post(
  "/send_platform_user_credentials",
  requireApiKey,
  async (req, res) => {
    const { to, temporaryPassword, gymName, resetPasswordLink, logoUrl } =
      req.body;

    if (!to || !temporaryPassword || !resetPasswordLink) {
      return res.status(400).json({
        message:
          "Missing required fields: to, temporaryPassword, resetPasswordLink",
      });
    }

    try {
      const subject = `Credenciales de tu cuenta${gymName ? ` | ${gymName}` : ""}`;
      await sendPlatformUserCredentialsEmail({
        to,
        subject,
        temporaryPassword,
        gymName: gymName ?? null,
        resetPasswordLink,
        logoUrl: logoUrl ?? null,
      }, resolveMailContext(req.body));

      logger.success("Platform user credentials email sent", { email: to });
      res.status(200).send();
    } catch (error: any) {
      if (respondIfDailyLimitReached(res, error)) return;

      logger.error("Error sending platform user credentials email", error, {
        email: to,
      });
      res.status(500).json({
        message: "Error sending platform user credentials email",
        error: error?.message,
      });
    }
  },
);

router.post("/send_client_app_invitation", requireApiKey, async (req, res) => {
  const {
    to,
    tempPassword,
    gymName,
    gymSlug,
    logoUrl,
    dashcoreLogoUrl,
    appLogoUrl,
    appStoreBadgeUrl,
    googlePlayBadgeUrl,
    appStoreLink,
    googlePlayLink,
    greetingName,
    gymAddress,
    isotipoUrl,
    backgroundUrl,
  } = req.body;

  if (!to || !tempPassword || !gymName || !gymSlug) {
    return res.status(400).json({
      message: "Missing required fields: to, tempPassword, gymName, gymSlug",
    });
  }

  try {
    const subject = `Bienvenido a la app | ${gymName}`;
    await sendClientAppInvitationEmail({
      to,
      subject,
      tempPassword,
      gymName,
      gymSlug,
      logoUrl: logoUrl ?? null,
      dashcoreLogoUrl: dashcoreLogoUrl ?? null,
      appLogoUrl: appLogoUrl ?? null,
      appStoreBadgeUrl: appStoreBadgeUrl ?? null,
      googlePlayBadgeUrl: googlePlayBadgeUrl ?? null,
      appStoreLink: appStoreLink ?? null,
      googlePlayLink: googlePlayLink ?? null,
      greetingName: greetingName ?? null,
      gymAddress: gymAddress ?? null,
      isotipoUrl: isotipoUrl ?? null,
      backgroundUrl: backgroundUrl ?? null,
    }, resolveMailContext(req.body));

    logger.success("Client app invitation email sent", { email: to });
    res
      .status(200)
      .json({ message: "Client app invitation email sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending client app invitation email", error, {
      email: to,
    });
    res.status(500).json({
      message: "Error sending client app invitation email",
      error: error?.message,
    });
  }
});

router.post(
  "/send_client_app_invitations_bulk",
  requireApiKey,
  async (req, res) => {
    const { invitations } = req.body ?? {};

    if (!Array.isArray(invitations) || invitations.length === 0) {
      return res.status(400).json({
        message: "Missing or empty required field: invitations",
      });
    }

    if (invitations.length > MAX_INVITATIONS_PER_REQUEST) {
      return res.status(400).json({
        message: `Too many invitations: max ${MAX_INVITATIONS_PER_REQUEST} per request`,
      });
    }

    const invalid = invitations.find(
      (i: any) => !i?.to || !i?.tempPassword || !i?.gymName || !i?.gymSlug,
    );
    if (invalid) {
      return res.status(400).json({
        message:
          "Each invitation requires: to, tempPassword, gymName, gymSlug",
      });
    }

    try {
      const result = await sendClientAppInvitationsBulk(invitations, resolveMailContext(req.body));
      logger.success("Client app invitations bulk processed", {
        requested: result.summary.requested,
        sent: result.summary.sent,
        failed: result.summary.failed,
      });
      res.status(200).json(result);
    } catch (error: any) {
      if (respondIfDailyLimitReached(res, error)) return;

      logger.error("Error processing client app invitations bulk", error);
      res.status(500).json({
        message: "Error processing client app invitations bulk",
        error: error?.message,
      });
    }
  },
);

// Acceso del atleta a Dashcore Athletes. Sin gimnasio: lo firma el entrenador.
router.post("/send_athlete_app_invitation", requireApiKey, async (req, res) => {
  const { to, tempPassword, trainerName, appStoreLink, googlePlayLink } =
    req.body;

  if (
    !to ||
    !tempPassword ||
    typeof trainerName !== "string" ||
    !trainerName.trim()
  ) {
    return res.status(400).json({
      message: "Missing required fields: to, tempPassword, trainerName",
    });
  }

  try {
    await sendAthleteAppInvitationEmail({
      to,
      subject: "Tu acceso a Dashcore Athletes",
      tempPassword,
      trainerName: trainerName.trim(),
      appStoreLink: appStoreLink ?? null,
      googlePlayLink: googlePlayLink ?? null,
    }, resolveMailContext(req.body));

    logger.success("Athlete app invitation email sent", { email: to });
    res
      .status(200)
      .json({ message: "Athlete app invitation email sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending athlete app invitation email", error, {
      email: to,
    });
    res.status(500).json({
      message: "Error sending athlete app invitation email",
      error: error?.message,
    });
  }
});

// Codigo de recuperacion del atleta. Sin gimnasio: nombre y entrenador son
// opcionales porque un atleta que nunca entro todavia no tiene nombre.
router.post(
  "/send_athlete_password_reset",
  requireApiKey,
  async (req, res) => {
    const { to, otp, athleteName, trainerName } = req.body;

    if (!to || !otp) {
      return res
        .status(400)
        .json({ message: "Missing required fields: to, otp" });
    }

    try {
      await sendAthletePasswordResetEmail(
        {
          to,
          subject: "Tu código de recuperación | Dashcore Athletes",
          otp,
          athleteName: athleteName ?? null,
          trainerName: trainerName ?? null,
        },
        resolveMailContext(req.body),
      );

      logger.success("Athlete password reset email sent", { email: to });
      res
        .status(200)
        .json({ message: "Athlete password reset email sent successfully" });
    } catch (error: any) {
      if (respondIfDailyLimitReached(res, error)) return;

      logger.error("Error sending athlete password reset email", error, {
        email: to,
      });
      res.status(500).json({
        message: "Error sending athlete password reset email",
        error: error?.message,
      });
    }
  },
);

router.post("/send_client_password_reset", requireApiKey, async (req, res) => {
  const { to, otp, gymName, logoUrl, greetingName, expiresAt, expiresInMinutes, gymTimezone } = req.body;

  if (!to || !otp || !gymName) {
    return res.status(400).json({
      message: "Missing required fields: to, otp, gymName",
    });
  }

  try {
    const subject = `Codigo de verificacion | ${gymName}`;
    await sendClientPasswordResetEmail({
      to,
      subject,
      otp,
      gymName,
      logoUrl: logoUrl ?? null,
      greetingName: greetingName ?? null,
      expiresAt: expiresAt ?? null,
      expiresInMinutes: expiresInMinutes ?? null,
      gymTimezone: gymTimezone ?? null,
    }, resolveMailContext(req.body));

    logger.success("Client password reset email sent", { email: to });
    res
      .status(200)
      .json({ message: "Client password reset email sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending client password reset email", error, {
      email: to,
    });
    res.status(500).json({
      message: "Error sending client password reset email",
      error: error?.message,
    });
  }
});

router.post("/send_manager_email_verification", requireApiKey, async (req, res) => {
  const { to, code, greetingName, expiresInMinutes } = req.body;

  if (!to || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res.status(400).json({
      message: "Missing or invalid fields: to, code (6 digits)",
    });
  }

  try {
    await sendManagerEmailVerificationEmail(
      {
        to,
        subject: "",
        code,
        greetingName: greetingName ?? null,
        expiresInMinutes: typeof expiresInMinutes === "number" ? expiresInMinutes : null,
      },
      resolveMailContext(req.body),
    );

    logger.success("Manager email verification sent", { email: to });
    res.status(200).json({ message: "Manager email verification sent successfully" });
  } catch (error: any) {
    if (respondIfDailyLimitReached(res, error)) return;

    logger.error("Error sending manager email verification", error, { email: to });
    res.status(500).json({
      message: "Error sending manager email verification",
      error: error?.message,
    });
  }
});

export default router;
