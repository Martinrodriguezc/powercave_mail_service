export interface Mail {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  logoUrl?: string | null;
  gymName?: string | null;
}

export interface ReminderMail extends Mail {
  userName: string;
  planName: string;
  expiryDate: string;
  publicId?: string;
}

export interface AdminRenewalReportMail extends Mail {
  expiringSoon: {
    userName: string;
    planName: string;
    expiryDate: string;
  }[];

  recentlyExpired: {
    userName: string;
    planName: string;
    expiryDate: string;
  }[];

  reportDate?: string;
  gymName?: string;
  logoUrl?: string | null;
}

export interface DailySalesReportMail extends Mail {
  reportDate: string;
  currency?: string | null;
  locale?: string | null;
  gymName?: string;
  logoUrl?: string | null;
  totalRevenue: number;
  planSales: {
    sales: {
      clientName: string;
      planName: string;
      amount: number;
      time: string;
    }[];
    totalAmount: number;
  };
  foodSales: {
    sales: {
      clientName: string;
      foodName: string;
      amount: number;
      time: string;
    }[];
    totalAmount: number;
  };
  merchandiseSales: {
    sales: {
      clientName: string;
      productName: string;
      amount: number;
      time: string;
    }[];
    totalAmount: number;
  };
}

export interface PasswordResetMail extends Mail {
  resetLink: string;
  gymName?: string;
  logoUrl?: string | null;
  /** Diseño nuevo: el backend lo manda solo cuando corresponde (UI nueva, entrenador o superadmin). */
  greetingName?: string | null;
  /** Hasta cuándo vale (ISO). */
  expiresAt?: string | null;
  expiresInMinutes?: number | null;
  gymTimezone?: string | null;
  /** A qué cuenta es: la App Trainer o el panel de DashCore. */
  product?: "trainer" | "panel" | null;
}

export interface PlatformUserCredentialsMail extends Mail {
  temporaryPassword: string;
  gymName: string | null;
  resetPasswordLink: string;
  logoUrl?: string | null;
}

export interface PaymentLinkMail extends Mail {
  clientName: string;
  paymentUrl: string;
  amount: string;
  description: string;
  providerName: string;
  providerLogoUrl: string;
  isRecurring: boolean;
  /** Diseño nuevo: el backend los manda solo a gyms con la UI nueva. */
  greetingName?: string | null;
  /** Nombre del staff que mandó el link; null si no se conoce. */
  senderName?: string | null;
  /** El socio lo pidió desde la App. */
  requestedByClient?: boolean | null;
  /** Un solo plan; con varios ítems va `itemsLabel`. */
  planName?: string | null;
  planDurationDays?: number | null;
  itemsLabel?: string | null;
  amountValue?: number | null;
  gymAddress?: string | null;
  /** Vencimiento del link (ISO). Solo en el link de pago. */
  expiresAt?: string | null;
  /** Cobro automático: `monthly` u otro intervalo, día del mes y próxima fecha (YYYY-MM-DD). */
  recurrence?: string | null;
  billingDay?: number | null;
  nextChargeDate?: string | null;
  currency?: string | null;
  locale?: string | null;
  gymTimezone?: string | null;
}

export interface PaymentFailedMail extends Mail {
  clientName: string;
  planName: string;
  amount: string;
  providerName: string;
  reason: string | null;
  willRetry: boolean;
  /** Diseño nuevo: el backend los manda solo a gyms con la UI nueva. */
  greetingName?: string | null;
  amountValue?: number | null;
  /** Cuándo se intentó el cobro (ISO). */
  chargedAt?: string | null;
  /** Término del plan vigente del socio (YYYY-MM-DD local del gimnasio). */
  planEndDate?: string | null;
  /** `monthly` u otro intervalo. */
  recurrence?: string | null;
  /** Link de la pasarela para pagar la cuota rechazada. Con él, el correo lleva el botón de pagar. */
  payUrl?: string | null;
  currency?: string | null;
  locale?: string | null;
  gymTimezone?: string | null;
}

export interface ClientPasswordResetMail extends Mail {
  otp: string;
  gymName: string;
  logoUrl?: string | null;
  /** Diseño nuevo: el backend lo manda solo cuando corresponde (UI nueva, entrenador o superadmin). */
  greetingName?: string | null;
  /** Hasta cuándo vale (ISO). */
  expiresAt?: string | null;
  expiresInMinutes?: number | null;
  gymTimezone?: string | null;
}

export interface ClientAppInvitationMail extends Mail {
  tempPassword: string;
  gymName: string;
  gymSlug: string;
  logoUrl?: string | null;
  dashcoreLogoUrl?: string | null;
  appLogoUrl?: string | null;
  appStoreBadgeUrl?: string | null;
  googlePlayBadgeUrl?: string | null;
  appStoreLink?: string | null;
  googlePlayLink?: string | null;
  /** Diseño nuevo: el backend los manda solo a gyms con la UI nueva. */
  greetingName?: string | null;
  gymAddress?: string | null;
  isotipoUrl?: string | null;
  backgroundUrl?: string | null;
}

export interface AthleteAppInvitationMail extends Mail {
  tempPassword: string;
  trainerName: string;
  appStoreLink?: string | null;
  googlePlayLink?: string | null;
}

export interface AthletePasswordResetMail extends Mail {
  otp: string;
  athleteName?: string | null;
  trainerName?: string | null;
}

export interface ManagerWelcomeMail extends Mail {
  userName: string;
  gymName: string;
  serviceStartDate: string;
  freeMonthEndsAt: string;
  /** Solo centros del registro self service con prueba gratis. */
  trialEndsAt?: string | null;
  loginLink: string;
  logoUrl?: string | null;
  /** Solo gyms con UI nueva: con él se usa el diseño nuevo. */
  greetingName?: string | null;
}

export interface StaffWelcomeMail extends Mail {
  userName: string;
  /** Solo gyms con UI nueva: activa el diseño del demo. */
  greetingName?: string | null;
  gymName: string;
  loginLink: string;
  logoUrl?: string | null;
}

// El entrenador no pertenece a ningun gimnasio, asi que estos dos correos no
// llevan gymName ni logoUrl: la cabecera es la marca de la plataforma.
export interface TrainerEmailVerificationMail extends Mail {
  userName: string;
  verificationLink: string;
  /** Diseño nuevo: lo manda el backend. Sin él, la plantilla anterior. */
  greetingName?: string | null;
  expiresInMinutes?: number | null;
}

/** Código para confirmar el correo al crear una cuenta (registro por cuenta propia). */
export interface ManagerEmailVerificationMail extends Mail {
  code: string;
  greetingName?: string | null;
  expiresInMinutes?: number | null;
}

/** Siempre con el diseño nuevo: no existía antes. */
export interface TrainerWelcomeMail extends Mail {
  greetingName?: string | null;
  loginLink: string;
}

export interface TrainerAccountExistsMail extends Mail {
  loginLink: string;
}

export interface ClientWelcomeMail extends Mail {
  gymName: string;
  greetingName?: string | null;
  planName?: string | null;
  /** Día local de término del plan, YYYY-MM-DD. */
  endDate?: string | null;
  /** El gimnasio cobra planes desde la app. */
  payInApp?: boolean;
  locale?: string;
}

export interface StaffInvitationMail extends Mail {
  greetingName?: string | null;
  inviteLink: string;
  inviterName: string | null;
  gymName: string | null;
  logoUrl?: string | null;
}

export interface TrainerInvitationMail extends Mail {
  gymName: string;
  loginLink: string;
  /** Diseño nuevo: lo manda el backend. Sin él, la plantilla anterior. */
  greetingName?: string | null;
  inviterName?: string | null;
  gymAddress?: string | null;
}

/** Un gimnasio creó la cuenta: el entrenador elige su contraseña y entra. */
export interface TrainerActivationMail extends Mail {
  gymName: string;
  activationLink: string;
  greetingName?: string | null;
  inviterName?: string | null;
  gymAddress?: string | null;
  /** La cuenta la creó otro gimnasio: este todavía tiene que ser aceptado. */
  mustAccept?: boolean;
}

export type LowStockItemKind = "material" | "inventory";

export interface LowStockAlertItem {
  kind: LowStockItemKind;
  name: string;
  currentStock: number;
  minStockAlert: number;
  unit?: string;
}

export interface LowStockAlertMail extends Omit<Mail, "to"> {
  to: string[];
  gymName: string;
  logoUrl?: string | null;
  generatedAt: string;
  materialItems: LowStockAlertItem[];
  inventoryItems: LowStockAlertItem[];
  hasMaterials: boolean;
  hasInventory: boolean;
}

export interface AppReleaseRecipient {
  email: string;
  name?: string | null;
  gymPublicId?: string | null;
  gymName?: string | null;
}

export interface AppReleaseContent {
  version: string;
  title: string;
  notes: string[];
  appLogoUrl?: string | null;
  appStoreLink?: string | null;
  googlePlayLink?: string | null;
  appStoreBadgeUrl?: string | null;
  googlePlayBadgeUrl?: string | null;
}

export interface AppReleaseMail extends AppReleaseContent {
  subject: string;
  recipients: AppReleaseRecipient[];
  sentBy: string;
  announcementPublicId: string;
}

export interface AppReleaseSendResult {
  email: string;
  status: "sent" | "failed";
  errorMessage: string | null;
}

export interface ReminderReportResult {
  publicId: string | null;
  email: string;
  status: "success" | "failed" | "skipped";
  error: string | null;
  reason: string | null; // Razón por la que no se envió (error, o "Ya se envió en las últimas 48 horas")
}

export interface CampaignBatchRecipient {
  email: string;
  html: string;
}

export interface CampaignBatchMail {
  recipients: CampaignBatchRecipient[];
  subject: string;
  gymName?: string | null;
  logoUrl?: string | null;
}

export interface CampaignSendResult {
  email: string;
  /** `blocked`: el gimnasio agoto su cupo diario, el correo no viajo a Resend. */
  status: "sent" | "failed" | "blocked";
  errorMessage: string | null;
}

export interface InactivityReminderMail extends Mail {
  userName: string;
  publicId: string;
  daysSinceLastVisit: number;
  lastAccessAt: string | null;
}

export interface GuestTrialConfirmationMail extends Mail {
  guestName: string;
  className: string;
  classDate: string;
  classTime: string;
  gymAddress: string | null;
  cancelUrl: string;
  /** Datos del diseño nuevo: el backend los manda solo a gyms con la UI nueva. */
  classEndTime?: string | null;
  trainerName?: string | null;
  /** Último día para cancelar, ya formateado ("martes 22 de diciembre a las 18:00"). */
  changesUntil?: string | null;
}

export const GUEST_TRIAL_CANCEL_REASONS = ["STAFF", "CLASS_CANCELLED"] as const;
export type GuestTrialCancelReason = (typeof GUEST_TRIAL_CANCEL_REASONS)[number];

export interface GuestTrialCancelledMail extends Mail {
  guestName: string;
  className: string;
  classDate: string;
  classTime: string;
  reason: GuestTrialCancelReason;
}
