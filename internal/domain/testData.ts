import fs from "fs";
import { sendDailySummaryMail } from "../service/dailySummary/dailySummary";
import { sendClientNotices } from "../service/clientNotice/clientNotice";
import path from "path";
import {
  sendBulkReminderMails,
  sendReminderReportEmail,
} from "../service/reminders";
import {
  sendClientAppInvitationEmail,
  sendClientAppInvitationsBulk,
  sendClientPasswordResetEmail,
  sendAthleteAppInvitationEmail,
  sendAthletePasswordResetEmail,
  sendPasswordResetEmail,
  sendPlatformUserCredentialsEmail,
} from "../service/credentials";
import {
  sendTrainerEmailVerificationEmail,
  sendTrainerAccountExistsEmail,
  sendTrainerInvitationEmail,
} from "../service/trainerAccount";
import {
  sendManagerWelcomeEmail,
  sendStaffWelcomeEmail,
} from "../service/welcome";
import { sendStaffInvitationEmail } from "../service/staffInvitation";
import { sendClientWelcomeEmail } from "../service/clientWelcome";
import { resolveMailContext } from "../service/mailLog";
import { sendPaymentLinkEmail } from "../service/paymentLink";
import { sendPaymentFailedEmail } from "../service/paymentFailed";
import {
  sendGuestTrialCancelledEmail,
  sendGuestTrialConfirmationEmail,
} from "../service/guestTrial";
import { sendLowStockAlertEmail } from "../service/lowStockAlert";
import { sendCampaignEmail } from "../service/campaign";
import { sendDailyAdminReportMail } from "../service/admin/admin_service";
import { sendDailySalesReportMail } from "../service/sales/sales_service";
import { sendSalesOrderFactoryMail } from "../b2b/salesOrder/service/salesOrderFactory";

// Envío de prueba de cualquier plantilla desde el panel de superadmin.
// `full` decide si el correo lleva datos generados o va en blanco: en blanco
// se ve el estado vacío real de cada plantilla, que es justo lo que se compara.

export interface TestMailContext {
  to: string;
  full: boolean;
  // Branding de un gimnasio real, para ver el correo tal como le llegaría.
  // Independiente de `full`: elegir gimnasio no rellena el contenido.
  gymName: string | null;
  logoUrl: string | null;
}

export interface TestMail {
  label: string;
  send: (ctx: TestMailContext) => Promise<unknown>;
}

const SENT_BY = "mail_tester";
// Los envios de prueba queman cuota real de Resend, asi que se registran igual.
// Van sin gimnasio: no consumen el cupo diario de nadie.
const testContext = () => resolveMailContext({ sentBy: SENT_BY });
const GYM = "Gimnasio de Prueba";
const LINK = "https://app.dashcore.cl";

const gym = ({ full, gymName }: TestMailContext) =>
  gymName ?? (full ? GYM : "");
const logo = ({ logoUrl }: TestMailContext) => logoUrl;
const link = (full: boolean) => (full ? LINK : "");
const subject = (text: string) => `[TEST] ${text}`;

// Los envíos masivos resuelven con un resumen en vez de lanzar: sin esto el
// tester reportaría "enviado" aunque el correo no haya salido.
const requireSent = async <T>(
  result: Promise<T>,
  sent: (value: T) => number,
): Promise<T> => {
  const value = await result;
  if (sent(value) === 0) {
    throw new Error("El envío de prueba no salió");
  }
  return value;
};

// Perezoso a propósito: es un fixture solo del tester, pero este módulo lo
// importa cmd/main.ts. Leerlo al arranque haría que el servicio entero no
// levante si el PDF no llega al deploy, y con él caerían todos los correos.
let testPdfBase64: string | null = null;
const getTestPdfBase64 = (): string => {
  testPdfBase64 ??= fs
    .readFileSync(path.join(__dirname, "../../assets/test-sales-order.pdf"))
    .toString("base64");
  return testPdfBase64;
};

export const TEST_MAILS: Record<string, TestMail> = {
  reminder: {
    label: "Recordatorio de vencimiento de plan",
    send: (ctx) =>
      requireSent(
        sendBulkReminderMails(
          [
            {
              to: ctx.to,
              subject: subject(
                `Recordatorio: tu plan vence pronto | ${gym(ctx)}`,
              ),
              gymName: gym(ctx),
              logoUrl: logo(ctx),
              userName: ctx.full ? "Camila Rojas" : "",
              planName: ctx.full ? "Plan Mensual Full" : "",
              expiryDate: ctx.full ? "20-08-2026" : "",
            },
          ],
          testContext(),
        ),
        (result) => result.successful,
      ),
  },

  reminder_report: {
    label: "Reporte administrativo de recordatorios",
    send: (ctx) =>
      requireSent(
        sendReminderReportEmail(
          ctx.full
            ? [
                {
                  publicId: "cli-0001",
                  email: "camila.rojas@example.com",
                  status: "success",
                  error: null,
                  reason: null,
                },
                {
                  publicId: "cli-0002",
                  email: "diego.munoz@example.com",
                  status: "skipped",
                  error: null,
                  reason: "Ya se envió un correo en las últimas 48 horas",
                },
                {
                  publicId: "cli-0003",
                  email: "sin-correo@example.com",
                  status: "failed",
                  error: "Invalid recipient",
                  reason: "Invalid recipient",
                },
              ]
            : [],
          [ctx.to],
          testContext(),
          gym(ctx),
          logo(ctx),
        ),
        (result) => result.sent,
      ),
  },

  daily_admin_report: {
    label: "Reporte diario de renovaciones (admin)",
    send: (ctx) =>
      sendDailyAdminReportMail(
        {
          to: ctx.to,
          subject: subject("Reporte diario de renovaciones"),
          gymName: gym(ctx),
          logoUrl: logo(ctx),
          reportDate: ctx.full ? "12 de agosto de 2026" : "",
          expiringSoon: ctx.full
            ? [
                {
                  userName: "Camila Rojas",
                  planName: "Plan Mensual Full",
                  expiryDate: "20-08-2026",
                },
                {
                  userName: "Diego Muñoz",
                  planName: "Plan Trimestral",
                  expiryDate: "22-08-2026",
                },
              ]
            : [],
          recentlyExpired: ctx.full
            ? [
                {
                  userName: "Valentina Soto",
                  planName: "Plan Mensual",
                  expiryDate: "05-08-2026",
                },
              ]
            : [],
        },
        testContext(),
      ),
  },

  client_notice: {
    label: "Aviso a cliente: plan por vencer (UI nueva)",
    send: (ctx) =>
      sendClientNotices(
        {
          kind: "expiring",
          gymName: gym(ctx),
          logoUrl: logo(ctx),
          notices: [
            {
              to: ctx.to,
              subject: subject("¡No pares ahora, Camila! Tu plan vence en 3 días 💪"),
              title: "Tu plan vence en 3 días.",
              body: "Si lo renuevas antes de que venza, sigues reservando tus clases y entrando con tu QR sin perder ni un día.\n\nLo pagas desde la App DashCore en un par de toques.",
              greetingName: "Camila",
              planName: "Mensual Full",
              endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
              price: ctx.full ? 35000 : null,
              daysLeft: 3,
            },
          ],
        },
        testContext(),
      ).then(() => undefined),
  },

  daily_summary: {
    label: "Resumen diario (managers)",
    send: (ctx) =>
      sendDailySummaryMail(
        {
          to: ctx.to,
          subject: subject(`¡Camila, así cerró el día en ${gym(ctx)}! 📊`),
          title: `Así cerró el día en ${gym(ctx)}.`,
          body: "Este es tu resumen de hoy. El detalle de cada venta y de cada cliente lo tienes en DashCore.",
          gymName: gym(ctx),
          greetingName: "Camila",
          appUrl: "https://app.dashcore.cl",
          sales: ctx.full
            ? { total: 412500, count: 14, lastWeekTotal: 380000, plans: 352500, store: 45000, dailyPasses: 15000 }
            : { total: 0, count: 0, lastWeekTotal: 0, plans: 0, store: null, dailyPasses: 0 },
          clients: ctx.full ? { entries: 64, newClients: 2 } : { entries: 0, newClients: 0 },
          expiringTomorrow: ctx.full
            ? { total: 4, rows: [{ name: "Camila Rojas", plan: "Mensual Full" }, { name: "Diego Muñoz", plan: "Trimestral" }] }
            : { total: 0, rows: [] },
          expiredToday: ctx.full
            ? { total: 1, rows: [{ name: "Valentina Soto", plan: "Mensual" }] }
            : { total: 0, rows: [] },
          expiringWeek: ctx.full ? 9 : 0,
          maintenances: ctx.full
            ? { total: 1, rows: [{ name: "Trotadora 3", quantity: 2, condition: null, date: "2026-12-19", overdue: false }] }
            : { total: 0, rows: [] },
        },
        testContext(),
      ),
  },

  daily_sales_report: {
    label: "Reporte diario de ventas",
    send: (ctx) =>
      sendDailySalesReportMail(
        {
          to: ctx.to,
          subject: subject("Reporte diario de ventas"),
          gymName: gym(ctx),
          logoUrl: logo(ctx),
          reportDate: ctx.full ? "12 de agosto de 2026" : "-",
          totalRevenue: ctx.full ? 187900 : 0,
          planSales: {
            sales: ctx.full
              ? [
                  {
                    clientName: "Camila Rojas",
                    planName: "Plan Mensual Full",
                    amount: 45000,
                    time: "09:41",
                  },
                  {
                    clientName: "Diego Muñoz",
                    planName: "Plan Trimestral",
                    amount: 120000,
                    time: "18:05",
                  },
                ]
              : [],
            totalAmount: ctx.full ? 165000 : 0,
          },
          foodSales: {
            sales: ctx.full
              ? [
                  {
                    clientName: "Valentina Soto",
                    foodName: "Barra proteica",
                    amount: 2900,
                    time: "12:30",
                  },
                ]
              : [],
            totalAmount: ctx.full ? 2900 : 0,
          },
          merchandiseSales: {
            sales: ctx.full
              ? [
                  {
                    clientName: "Matías Pérez",
                    productName: "Polera DashCore",
                    amount: 20000,
                    time: "19:40",
                  },
                ]
              : [],
            totalAmount: ctx.full ? 20000 : 0,
          },
        },
        testContext(),
      ),
  },

  campaign_email: {
    label: "Campaña / promoción",
    send: (ctx) =>
      sendCampaignEmail(
        {
          to: ctx.to,
          subject: subject("Campaña de prueba"),
          gymName: gym(ctx),
          logoUrl: logo(ctx),
          html: ctx.full
            ? `<div style="font-family:'Segoe UI',Arial,sans-serif;background:#0f0f0f;color:#d1d5db;padding:32px;">
               <h1 style="color:#f5b305;margin:0 0 16px;">30% de descuento</h1>
               <p style="margin:0;">Renueva tu plan antes del 31 de agosto y obtén 30% en tu próxima mensualidad.</p>
             </div>`
            : "",
        },
        testContext(),
      ),
  },

  trainer_email_verification: {
    label: "Verificar correo (entrenador)",
    send: (ctx) =>
      sendTrainerEmailVerificationEmail({
        to: ctx.to,
        subject: subject("Verifica tu correo"),
        userName: "Ana",
        verificationLink: link(ctx.full),
      }, testContext()),
  },

  trainer_invitation: {
    label: "Invitación a un gimnasio (entrenador)",
    send: (ctx) =>
      sendTrainerInvitationEmail({
        to: ctx.to,
        subject: subject("Te invitaron a su equipo"),
        gymName: gym(ctx),
        loginLink: link(ctx.full),
      }, testContext()),
  },

  trainer_account_exists: {
    label: "Ya tienes una cuenta (entrenador)",
    send: (ctx) =>
      sendTrainerAccountExistsEmail({
        to: ctx.to,
        subject: subject("Ya tienes una cuenta"),
        loginLink: link(ctx.full),
      }, testContext()),
  },

  password_reset: {
    label: "Restablecer contraseña (staff / plataforma)",
    send: (ctx) =>
      sendPasswordResetEmail({
        to: ctx.to,
        subject: subject("Restablece tu contraseña"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        resetLink: link(ctx.full),
      }, testContext()),
  },

  platform_user_credentials: {
    label: "Credenciales de cuenta nueva",
    send: (ctx) =>
      sendPlatformUserCredentialsEmail({
        to: ctx.to,
        subject: subject("Credenciales de tu cuenta"),
        gymName: gym(ctx) || null,
        logoUrl: logo(ctx),
        temporaryPassword: ctx.full ? "Temp-2026-Ax9" : "",
        resetPasswordLink: link(ctx.full),
      }, testContext()),
  },

  client_app_invitation: {
    label: "Invitación a la app de clientes",
    send: (ctx) =>
      sendClientAppInvitationEmail({
        to: ctx.to,
        subject: subject("Bienvenido a la app"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        gymSlug: ctx.full ? "gimnasio-de-prueba" : "",
        tempPassword: ctx.full ? "Temp-2026-Ax9" : "",
        appStoreLink: link(ctx.full),
        googlePlayLink: link(ctx.full),
      }, testContext()),
  },

  client_app_invitations_bulk: {
    label: "Invitación a la app — envío masivo",
    send: (ctx) =>
      requireSent(
        sendClientAppInvitationsBulk([
          {
            to: ctx.to,
            gymName: gym(ctx),
            logoUrl: logo(ctx),
            gymSlug: ctx.full ? "gimnasio-de-prueba" : "",
            tempPassword: ctx.full ? "Temp-2026-Ax9" : "",
            appStoreLink: link(ctx.full),
            googlePlayLink: link(ctx.full),
          },
        ], testContext()),
        (result) => result.summary.sent,
      ),
  },

  athlete_app_invitation: {
    label: "Acceso a Dashcore Athletes (atleta del entrenador)",
    send: (ctx) =>
      sendAthleteAppInvitationEmail({
        to: ctx.to,
        subject: subject("Tu acceso a Dashcore Athletes"),
        trainerName: ctx.full ? "Ana Soto" : "",
        tempPassword: ctx.full ? "Temp-2026-Ax9" : "",
        appStoreLink: link(ctx.full),
        googlePlayLink: link(ctx.full),
      }, testContext()),
  },

  athlete_password_reset: {
    label: "Código de recuperación (app de atletas)",
    send: (ctx) =>
      sendAthletePasswordResetEmail({
        to: ctx.to,
        subject: subject("Tu código de recuperación"),
        otp: ctx.full ? "482913" : "",
        athleteName: ctx.full ? "Ana" : null,
        trainerName: ctx.full ? "Luis Pardo" : null,
      }, testContext()),
  },

  client_password_reset: {
    label: "Código de verificación (app de clientes)",
    send: (ctx) =>
      sendClientPasswordResetEmail({
        to: ctx.to,
        subject: subject("Código de verificación"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        otp: ctx.full ? "482913" : "",
      }, testContext()),
  },

  manager_welcome: {
    label: "Bienvenida a manager",
    send: (ctx) =>
      sendManagerWelcomeEmail({
        to: ctx.to,
        subject: subject("Bienvenido a Dashcore"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        userName: ctx.full ? "Camila Rojas" : "",
        serviceStartDate: ctx.full ? "12 de agosto de 2026" : "",
        freeMonthEndsAt: ctx.full ? "12 de septiembre de 2026" : "",
        loginLink: link(ctx.full),
      }, testContext()),
  },

  staff_welcome: {
    label: "Bienvenida a staff",
    send: (ctx) =>
      sendStaffWelcomeEmail({
        to: ctx.to,
        subject: subject("Bienvenido al equipo"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        userName: ctx.full ? "Diego Muñoz" : "",
        greetingName: ctx.full ? "Diego" : null,
        loginLink: link(ctx.full),
      }, testContext()),
  },

  client_welcome: {
    label: "Bienvenida al cliente (App DashCore)",
    send: (ctx) =>
      sendClientWelcomeEmail({
        to: ctx.to,
        subject: "",
        gymName: gym(ctx) || "Box Pulso",
        greetingName: ctx.full ? "Camila" : null,
        planName: ctx.full ? "Mensual Full" : null,
        endDate: ctx.full ? "2027-01-18" : null,
        payInApp: ctx.full,
      }, testContext()),
  },

  staff_invitation: {
    label: "Invitación al equipo (staff)",
    send: (ctx) =>
      sendStaffInvitationEmail({
        to: ctx.to,
        subject: subject("Te invitaron al equipo"),
        greetingName: ctx.full ? "Valentina" : null,
        gymName: gym(ctx) || null,
        inviterName: ctx.full ? "Camila Rojas" : null,
        inviteLink: link(ctx.full),
      }, testContext()),
  },

  payment_link: {
    label: "Link de pago",
    send: (ctx) =>
      sendPaymentLinkEmail({
        to: ctx.to,
        subject: subject("Link de pago"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        clientName: ctx.full ? "Camila Rojas" : "",
        paymentUrl: link(ctx.full),
        amount: ctx.full ? "$45.000 CLP" : "",
        description: ctx.full ? "Plan Mensual Full — agosto 2026" : "",
        providerName: ctx.full ? "Mercado Pago" : "",
        providerLogoUrl: "",
        isRecurring: false,
      }, testContext()),
  },

  payment_failed: {
    label: "Cobro recurrente rechazado",
    send: (ctx) =>
      sendPaymentFailedEmail({
        to: ctx.to,
        subject: subject("Tu pago no se pudo procesar"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        clientName: ctx.full ? "Camila Rojas" : "",
        planName: ctx.full ? "Plan Mensual Full" : "",
        amount: ctx.full ? "$45.000 CLP" : "",
        providerName: "Mercado Pago",
        reason: ctx.full ? "Tu tarjeta no tenía saldo suficiente" : null,
        willRetry: ctx.full,
      }, testContext()),
  },

  guest_trial_confirmation: {
    label: "Clase de prueba confirmada",
    send: (ctx) =>
      sendGuestTrialConfirmationEmail({
        to: ctx.to,
        subject: subject("Tu clase de prueba está confirmada"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        guestName: ctx.full ? "Camila Rojas" : "",
        className: ctx.full ? "Funcional HIIT" : "",
        classDate: ctx.full ? "martes 2 de diciembre" : "",
        classTime: ctx.full ? "19:30" : "",
        gymAddress: ctx.full ? "Av. Apoquindo 4500, Las Condes" : null,
        cancelUrl: link(ctx.full),
      }, testContext()),
  },

  guest_trial_cancelled: {
    label: "Clase de prueba cancelada",
    send: (ctx) =>
      sendGuestTrialCancelledEmail({
        to: ctx.to,
        subject: subject("Tu clase de prueba fue cancelada"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        guestName: ctx.full ? "Camila Rojas" : "",
        className: ctx.full ? "Funcional HIIT" : "",
        classDate: ctx.full ? "martes 2 de diciembre" : "",
        classTime: ctx.full ? "19:30" : "",
        reason: "CLASS_CANCELLED",
      }, testContext()),
  },

  low_stock_alert: {
    label: "Alerta de stock bajo",
    send: (ctx) =>
      sendLowStockAlertEmail({
        to: [ctx.to],
        subject: subject("Alerta de stock bajo"),
        gymName: gym(ctx),
        logoUrl: logo(ctx),
        generatedAt: ctx.full ? "12-08-2026 09:00" : "",
        materialItems: ctx.full
          ? [
              {
                kind: "material",
                name: "Proteína whey",
                currentStock: 2,
                minStockAlert: 10,
                unit: "kg",
              },
            ]
          : [],
        inventoryItems: ctx.full
          ? [
              {
                kind: "inventory",
                name: "Barra proteica chocolate",
                currentStock: 4,
                minStockAlert: 24,
                unit: "un",
              },
            ]
          : [],
        hasMaterials: ctx.full,
        hasInventory: ctx.full,
      }, testContext()),
  },

  sales_order_to_factory: {
    label: "Orden de venta a fábrica (B2B, con PDF)",
    send: (ctx) =>
      sendSalesOrderFactoryMail({
        to: ctx.to,
        gymName: gym(ctx) || null,
        gymLegalName:
          ctx.gymName ?? (ctx.full ? "Gimnasio de Prueba SpA" : null),
        gymRut: ctx.full ? "76.543.210-K" : null,
        logoUrl: logo(ctx),
        orderNumber: ctx.full ? 1042 : 0,
        purchaseOrderNumber: ctx.full ? "4500123" : null,
        createdAtISO: ctx.full ? "2026-08-12T12:00:00.000Z" : "",
        clientBusinessName: ctx.full ? "Distribuidora Andes Ltda." : "",
        clientRut: ctx.full ? "77.111.222-3" : null,
        notes: ctx.full ? "Entregar en bodega, horario 09:00 a 13:00." : null,
        lines: ctx.full
          ? [
              {
                productName: "Barra proteica chocolate",
                description: "Caja de 24 unidades",
                quantity: 10,
                quantityUnit: "BOX",
                unitPrice: "18.990",
                lineTotal: "189.900",
              },
              {
                productName: "Proteína whey",
                description: null,
                quantity: 25,
                quantityUnit: "KG",
                unitPrice: "12.500",
                lineTotal: "312.500",
              },
            ]
          : [],
        subtotal: ctx.full ? "502.400" : "0",
        taxAmount: ctx.full ? "95.456" : "0",
        taxPercent: 19,
        total: ctx.full ? "597.856" : "0",
        attachment: {
          filename: "nota-de-venta-1042.pdf",
          contentBase64: getTestPdfBase64(),
          mimeType: "application/pdf",
        },
      }, testContext()),
  },
};

export const TEST_MAIL_TYPES = Object.entries(TEST_MAILS).map(
  ([id, { label }]) => ({ id, label }),
);
