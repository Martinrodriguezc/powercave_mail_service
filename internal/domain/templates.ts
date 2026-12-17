import fs from "fs";
import path from "path";

export const reminderTemplate = fs.readFileSync(
  path.join(__dirname, "../html/reminder.html"),
  "utf8",
);

export const dailyAdminReportTemplate = fs.readFileSync(
  path.join(__dirname, "../html/daily_admin_report.html"),
  "utf8",
);

export const redesignLayoutTemplate = fs.readFileSync(
  path.join(__dirname, "../html/redesign_layout.html"),
  "utf8",
);

export const clientNoticeTemplate = fs.readFileSync(
  path.join(__dirname, "../html/client_notice.html"),
  "utf8",
);

export const dailySalesReportTemplate = fs.readFileSync(
  path.join(__dirname, "../html/daily_sales_report.html"),
  "utf8",
);

export const reminderReportTemplate = fs.readFileSync(
  path.join(__dirname, "../html/reminder_report.html"),
  "utf8",
);

export const passwordResetTemplate = fs.readFileSync(
  path.join(__dirname, "../html/password_reset.html"),
  "utf8",
);

export const platformUserCredentialsTemplate = fs.readFileSync(
  path.join(__dirname, "../html/platform_user_credentials.html"),
  "utf8",
);

export const paymentLinkTemplate = fs.readFileSync(
  path.join(__dirname, "../html/payment_link.html"),
  "utf8",
);

export const clientAppInvitationTemplate = fs.readFileSync(
  path.join(__dirname, "../html/client_app_invitation.html"),
  "utf8",
);

export const clientPasswordResetTemplate = fs.readFileSync(
  path.join(__dirname, "../html/client_password_reset.html"),
  "utf8",
);

export const managerWelcomeTemplate = fs.readFileSync(
  path.join(__dirname, "../html/manager_welcome.html"),
  "utf8",
);

export const staffWelcomeTemplate = fs.readFileSync(
  path.join(__dirname, "../html/staff_welcome.html"),
  "utf8",
);

export const staffInvitationTemplate = fs.readFileSync(
  path.join(__dirname, "../html/staff_invitation.html"),
  "utf8",
);

export const lowStockAlertTemplate = fs.readFileSync(
  path.join(__dirname, "../html/low_stock_alert.html"),
  "utf8",
);

export const appReleaseTemplate = fs.readFileSync(
  path.join(__dirname, "../html/app_release.html"),
  "utf8",
);

export const trainerEmailVerificationTemplate = fs.readFileSync(
  path.join(__dirname, "../html/trainer_email_verification.html"),
  "utf8",
);

export const trainerAccountExistsTemplate = fs.readFileSync(
  path.join(__dirname, "../html/trainer_account_exists.html"),
  "utf8",
);

export const trainerInvitationTemplate = fs.readFileSync(
  path.join(__dirname, "../html/trainer_invitation.html"),
  "utf8",
);

export const athleteAppInvitationTemplate = fs.readFileSync(
  path.join(__dirname, "../html/athlete_app_invitation.html"),
  "utf8",
);

export const athletePasswordResetTemplate = fs.readFileSync(
  path.join(__dirname, "../html/athlete_password_reset.html"),
  "utf8",
);

export const paymentFailedTemplate = fs.readFileSync(
  path.join(__dirname, "../html/payment_failed.html"),
  "utf8",
);

export const inactivityReminderTemplate = fs.readFileSync(
  path.join(__dirname, "../html/inactivity_reminder.html"),
  "utf8",
);

export const guestTrialConfirmationTemplate = fs.readFileSync(
  path.join(__dirname, "../html/guest_trial_confirmation.html"),
  "utf8",
);

export const guestTrialCancelledTemplate = fs.readFileSync(
  path.join(__dirname, "../html/guest_trial_cancelled.html"),
  "utf8",
);
