# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

PowerCave Mail Service — a standalone Express microservice that sends transactional emails for the PowerCave gym management platform. It uses **Resend** as the email provider and **Prisma + PostgreSQL** for logging sent emails.

This service is called by the PowerCave backend via REST API (authenticated with `X-API-Key` header). It runs on port 3000 by default.

## Commands

```bash
npm run dev          # Run with ts-node (no build step)
npm run build        # TypeScript compile to dist/
npm run prisma:migrate  # Create/apply migrations (dev)
npm run migrate:deploy  # Apply migrations (production)
npm run prisma:studio   # Open Prisma Studio DB browser
npm test             # node:test con tsx (internal/**/*.test.ts), con snapshots del HTML
```

No hay linting. Los tests usan `node:test` sin dependencias nuevas. Un snapshot (`*.test.ts.snapshot`) fija el HTML de hoy: si cambia sin querer es un bug, y se regenera a propósito con `node --import tsx --test --test-update-snapshots "internal/**/*.test.ts"`.

**Multi-país:** los montos y las fechas que arma este servicio salen de `currency`, `locale` y `gymTimezone` del body, que el backend manda con el contexto del gimnasio. Se leen con `gymFormat` y se formatean con `formatMoney`, `formatLongDate` y `formatDateTime` (`internal/domain/format.ts`). Sin esos campos, todo queda en CLP, es-CL y Santiago.

## Architecture

Go-inspired layout with `cmd/`, `internal/`, `config/`, `utils/`:

- **`cmd/main.ts`** — Express app entry point, CORS setup, mounts all routes under `/mail`
- **`internal/controllers/`** — Route handlers (one file per email domain). Each registers routes on a sub-router, all merged in `index.ts`
- **`internal/service/`** — Business logic. `mail.ts` is the core Resend send function; other files compose HTML and call it
- **`internal/domain/`** — TypeScript interfaces (`Mail`, `ReminderMail`, `DiscountMail`, etc.), HTML template loading, logo handling
- **`internal/html/`** — HTML email templates with placeholder tokens replaced at send time
- **`internal/middleware.ts/`** — Auth middleware (this is a directory despite the `.ts` suffix)
- **`config/config.ts`** — Central env var config object
- **`utils/logger.ts`** — Pino-based structured logger
- **`prisma/schema.prisma`** — `EmailLog` model for tracking sent emails
- **`internal/service/mailLog.ts`** — contexto de gimnasio, tope diario y escritura del registro

## API Endpoints

All routes are prefixed with `/mail`. Two auth strategies:

| Auth | Middleware | Used by |
|------|-----------|---------|
| API Key (`X-API-Key` header) | `requireApiKey` | Backend service-to-service calls |
| JWT (`Authorization: Bearer`) | `requireAuth` + `requireMailServiceAccess` | Frontend direct calls (MANAGER/SUPERADMIN only) |

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/mail/send_reminder` | API Key | Bulk plan expiry reminders + admin report |
| POST | `/mail/send_discount_email` | None | Single or bulk discount/promo emails |
| POST | `/mail/send_daily_admin_report` | API Key | Daily admin renewal summary |
| POST | `/mail/send_daily_summary` | API Key | Daily summary for managers. Editables `subject`, `title`, `body` más los datos opcionales `greetingName`, `date`, `sales` (`total`, `count`, `lastWeekTotal`, `plans`, `store` null sin tienda, `dailyPasses`), `clients` (`entries`, `newClients`), `expiredToday`, `expiringTomorrow`, `expiringWeek`, `maintenances` (`name`, `quantity`, `condition`, `date`, `overdue`). Un bloque sin datos no se dibuja |
| POST | `/mail/preview/daily_summary` | JWT (MANAGER/SUPERADMIN) | HTML real del Resumen diario con datos de ejemplo, para la vista previa del editor. No envía nada (`{ subject, title, body }` → `{ subject, html }`; un `logoUrl` se ignora) |
| POST | `/mail/send_client_notice` | API Key | Avisos a clientes de la UI nueva (`kind`: expiring, expired, inactive), ya personalizados por el backend: `{ kind, notices: [{ to, subject, title, body, publicId?, clientName?, greetingName?, planName?, endDate?, price?, daysLeft?, lastVisit?, daysAway? }], gymName, gymAddress?, logoUrl, ctaUrl?, appStoreLink?, googlePlayLink? }` → `{ results: [{ to, status }], limitReached }`. Los tres usan el diseño nuevo (bloque "Tu plan" con los campos opcionales, sin logo, botón ni tiendas) cuando llegan `greetingName` o `endDate`; si no, la plantilla anterior |
| POST | `/mail/preview/client_notice` | JWT (MANAGER/SUPERADMIN) | HTML real de un aviso a clientes con datos de ejemplo (`{ kind, subject, title, body, logoUrl? }` → `{ subject, html }`). No envía nada |
| POST | `/mail/send_daily_sales_report` | API Key | Daily sales summary |
| POST | `/mail/send_receipt` | API Key | Comprobante de pago al socio (solo gyms con la UI nueva): `{ to, gymName, gymAddress?, greetingName?, items: [{ kind: plan|enrollment|store, label, amount, quantity }], total, methods: [nombre], paidAt, validUntil?, recurring? }`. Un correo por pago que se adapta a plan, tienda, mixto o cobro mensual |
| POST | `/mail/preview/receipt` | JWT (MANAGER/SUPERADMIN) | HTML del comprobante con un ejemplo mixto, para Configuración. No envía nada |
| POST | `/mail/send_password_reset` | API Key | Password reset link email |
| POST | `/mail/send_platform_user_credentials` | API Key | New user credentials email |
| POST | `/mail/send_manager_email_verification` | API Key | Código de 6 dígitos para confirmar el correo al crear una cuenta (registro por cuenta propia), con el diseño del demo: `{ to, code, greetingName?, expiresInMinutes? }`. Todavía no lo llama nadie: el backend del registro no existe |
| POST | `/mail/send_trainer_email_verification` | API Key | Trainer email verification link (24h) |
| POST | `/mail/send_trainer_account_exists` | API Key | Notice that the email already has an account |
| POST | `/mail/send_trainer_invitation` | API Key | A gym invited the trainer to join |
| POST | `/mail/send_trainer_activation` | API Key | Un gimnasio creó la cuenta del entrenador: link para elegir su contraseña en el portal web (7 días), siempre con el diseño nuevo: `{ to, gymName, activationLink, greetingName?, inviterName?, gymAddress?, mustAccept? }`. `mustAccept` si la cuenta la creó otro gimnasio |
| POST | `/mail/send_trainer_welcome` | API Key | Bienvenida al entrenador al terminar de crear su cuenta (verificó el correo o entró con Google), siempre con el diseño nuevo: `{ to, greetingName?, loginLink }` |
| POST | `/mail/send_athlete_app_invitation` | API Key | Athlete credentials for Dashcore Athletes, signed by the trainer |
| POST | `/mail/send_athlete_password_reset` | API Key | 6-digit recovery code for the athlete, no gym |
| POST | `/mail/send_client_welcome` | API Key | Bienvenida al socio que activó la App DashCore (solo gyms con UI nueva), con el diseño del demo y sin botón: `{ to, gymName, greetingName?, planName?, endDate?, payInApp? }` |
| POST | `/mail/send_payment_failed` | API Key | Notice to the member that their recurring charge was rejected |
| POST | `/mail/send_inactivity_reminder` | API Key | "We miss you" to members with an active plan and no visits in X days (once per streak) |
| POST | `/mail/send_guest_trial_confirmation` | API Key | Free trial class booked by a guest from the public link, with cancel button |
| POST | `/mail/send_guest_trial_cancelled` | API Key | Guest free trial class cancelled by the gym (`reason`: `STAFF` / `CLASS_CANCELLED`) |
| GET | `/mail/last-emails-by-tenant` | JWT | Recent emails grouped by tenant |
| GET | `/mail/usage` | JWT (SUPERADMIN) | Consumo de correos: hoy, mes, por gimnasio y por tipo (`?month=YYYY-MM`) |
| GET | `/mail/test/types` | JWT (SUPERADMIN) | Lista los tipos de correo testeables |
| POST | `/mail/test/send` | JWT (SUPERADMIN) | Envía una plantilla de prueba (`{ type, to?, withTestData, gymName?, logoUrl? }`) |

## Email Templates

HTML templates live in `internal/html/` and are loaded once at startup via `fs.readFileSync` in `internal/domain/templates.ts`. Templates use string replacement (not a templating engine) — placeholders like `{{userName}}` are replaced in service functions.

Each gym can attach its logo as an inline CID attachment (`internal/domain/logo.ts`).

El logo de DashCore vive en `assets/`. El sufijo del archivo nombra el **fondo**, igual que en el frontend: `dashcore-logo.png` va sobre fondo oscuro (las 12 plantillas dark) y `dashcore-logo-light.png` sobre fondo claro (la nota de venta B2B). Se adjunta como CID desde `sendMail` solo si el HTML referencia `cid:dashcore_logo"` o `cid:dashcore_logo_light"` — la comilla de cierre importa, sin ella el primer CID matchea al segundo. El pie de todas las plantillas dice "© {{year}} DashCore", no el nombre del gimnasio. El naranjo de marca es `#f5b305` y los títulos usan `'Gemunu Libre'` con fallback a `'Segoe UI'`. **La webfont solo carga en Apple Mail / iOS Mail / Samsung Mail / Outlook Mac**: Gmail y Outlook eliminan el `<link>` externo y siempre ven el fallback. Es progressive enhancement asumido (decisión del usuario, ago-2026).

Por eso **los tamaños de tipografía se eligen para el fallback, no para Gemunu**. Gemunu es condensada y tienta a subir el `font-size` para compensar, pero eso rompe el render de la mayoría: el `<h1>` a 32px/`letter-spacing:3px` partía el nombre del gimnasio en dos líneas de 74px de alto en Gmail. A 28px/`ls:2px` entra en una línea para un nombre de largo típico. Para medirlo: `node scripts/preview.mjs <template> "<nombre del gym>"`.

**Correos del demo del rediseño** (`Dashcore-Redesign/correos/`, variante Red Hat): comparten `redesign_layout.html` + `internal/service/redesign/layout.ts` (fondo `mail-background.jpg` como CID `mail_background`, isotipo `dashcore-isotipo.png` como CID `dashcore_isotipo`, saludo con el nombre en Newsreader itálica, tarjeta, firma y pie, sin logo del gimnasio). Cada correo arma solo su contenido con `renderRedesignMail`, `titleHtml`, `paragraphs`, `dataBox`, `heading` y `rowsTable`. Ya migrados: el resumen diario y los tres avisos a clientes, `expiring`, `expired` e `inactive` (`renderPlanNoticeHTML`, con los textos por kind en `PLAN_COPY`). También la invitación a la App (`internal/service/appInvitation/`): como el envío masivo usa la API batch de Resend, sin adjuntos, sus imágenes van por URL (`isotipoUrl`, `backgroundUrl`, del S3 público `app-badges/`) y no por CID. `invitationMail` elige: con `isotipoUrl` y `backgroundUrl` (el backend los manda solo a gyms con `newUi`) el diseño nuevo, si no `composeClientAppInvitationHtml` de siempre. También el link de pago y la solicitud de cobro automático (`internal/service/paymentLink/redesign.ts`, mismo endpoint `/mail/send_payment_link`): `paymentLinkMail` usa el diseño nuevo solo si llega `amountValue` (el backend lo manda solo con `newUi`), junto a `greetingName`, `senderName`, `requestedByClient`, `planName`, `planDurationDays`, `itemsLabel`, `gymAddress`, `expiresAt`, `recurrence`, `billingDay` y `nextChargeDate`; si no, `composePaymentLinkHtml` y el asunto de siempre. Sale de a uno, así que las imágenes van por CID. También el aviso de cobro rechazado (`internal/service/paymentFailed/redesign.ts`, endpoint `/mail/send_payment_failed`): `paymentFailedMail` usa el diseño nuevo solo si llega `amountValue` (con `greetingName`, `chargedAt`, `planEndDate`, `recurrence`), sin botón de pagar y con texto neutro (no culpa al banco ni dice "hoy" si el intento fue otro día); si no, `composePaymentFailedHtml` y el asunto de siempre. También la invitación al equipo de staff (`internal/service/staffInvitation.ts`, `/mail/send_staff_invitation`): siempre con el diseño nuevo, porque el backend solo la manda a gyms con `newUi`. Y la bienvenida al staff (`internal/service/staffWelcome.ts`, `/mail/send_staff_welcome`): `staffWelcomeMail` usa el diseño nuevo solo si llega `greetingName` (el backend lo manda al aceptar la invitación, solo `newUi`); si no, `staff_welcome.html` y el asunto de siempre. También la confirmación de la clase de prueba (`internal/service/guestTrial.ts`, `/mail/send_guest_trial_confirmation`): `guestTrialConfirmationMail` usa el diseño nuevo solo si llega `changesUntil` (con `classEndTime` y `trainerName`, solo `newUi`), con un solo link para cancelar; si no, `guest_trial_confirmation.html` y el asunto de siempre. También la bienvenida al manager (`internal/service/managerWelcome.ts`, `/mail/send_manager_welcome`): `managerWelcomeMail` usa el diseño nuevo solo si llega `greetingName` (solo `newUi`), con la caja "Tu cuenta" en vez de "Tu plan" porque el backend no tiene el plan ni el precio; si no, `manager_welcome.html` y el asunto de siempre. También la bienvenida al socio (`internal/service/clientWelcome.ts`) y el comprobante de pago (`internal/service/receipt/`), que solo se mandan a gyms con `newUi`. Y la recuperación de contraseña (`internal/service/passwordReset/passwordReset.ts`): `passwordResetMail` (`/mail/send_password_reset`, entrenador y equipo, con botón; `product` `trainer` o `panel` cambia los textos) y `clientPasswordResetMail` (`/mail/send_client_password_reset`, el socio, con el código de 6 dígitos en vez del botón porque la App pide el código) usan el diseño nuevo solo si llega `greetingName`, con `expiresAt`, `expiresInMinutes` y `gymTimezone` para "Vence a las…"; si no, `password_reset.html` / `client_password_reset.html` y el asunto de siempre. El backend manda `greetingName` al entrenador y al superadmin siempre (no tienen gym ni flag) y a socios y equipo solo con `newUi`. Y los del entrenador (`internal/service/trainerMails/trainerMails.ts`): `trainerVerificationMail` (`/mail/send_trainer_email_verification`, con el enlace de 24 h y no el código del demo, gate `greetingName`, `expiresInMinutes` para "Vence"), `trainerInvitationMail` (`/mail/send_trainer_invitation`, gate `greetingName`, con `inviterName` y `gymAddress` opcionales; el entrenador ya tiene cuenta, así que acepta en la app) y `trainerWelcomeMail` (`/mail/send_trainer_welcome`, nuevo, siempre diseño nuevo, sin gimnasio). El backend manda `greetingName` al entrenador siempre. "Ya tienes una cuenta" sigue con la plantilla anterior. Y la verificación del manager (`internal/service/managerVerification/managerVerification.ts`, `/mail/send_manager_email_verification`): nueva, siempre diseño nuevo, con el código en el asunto y en la caja "Tu código" (agrupado de a 3); queda lista para el backend del registro, que todavía no existe. Con esto, todos los correos del demo están migrados. `expiresIn` ("En 24 horas" / "En 10 minutos") vive en `layout.ts`. El botón subrayado de todos es `ctaLink` de `layout.ts`. Para migrar otro, seguir ese patrón. **Modo oscuro de Outlook** (iOS, Android y web) invierte los colores e ignora `color-scheme`: `renderRedesignMail` le pone a cada etiqueta una clase por su color de texto o fondo (`ol-c-<hex>`, `ol-bg-<hex>`) y el `<style>` suma las reglas `[data-ogsc]`/`[data-ogsb]` que fijan esos colores, así el correo se ve claro igual que en el resto.

**Excepción: `client_notice.html` (solo respaldo de los avisos cuando el backend no manda los datos nuevos) sigue el primer rediseño, no el estilo oscuro.** Es clara (fondo `#e4e7eb`, tarjeta blanca con radio 20), usa Red Hat Display/Text con fallback a `'Segoe UI'`, el ámbar `#dd920d` del rediseño y el logo `dashcore_logo_light` en el pie. Los colores viven en la constante `DS` de `internal/service/redesign/layout.ts`, con los mismos nombres que `tokens.css` del frontend. `renderDailySummaryHTML` recibe dónde apuntan los logos: CID al enviar, URL y data URI en la vista previa.

Para ver una plantilla en el navegador sin enviarla: `node scripts/preview.mjs <template>` → `scripts/preview.html`.

## Key Patterns

- **Bulk sends** use sequential processing with 1-2s delays between emails (rate limiting for Resend)
- **Reminder deduplication**: the reminder service checks `EmailLog` to skip recipients who received a reminder in the last 48 hours
- **Email logging**: **todos** los envíos se registran en `mail_logs` (`EmailLog`) con una sola escritura y el estado final (`sent`/`failed`/`blocked`), atribuidos al gimnasio (`gymPublicId`, `gymName`, `localDay`). El registro y el chequeo de cupo viven en `internal/service/mailLog.ts` y se aplican en los 4 puntos que tocan Resend. Ver `docs/contracts/_common.md`
- **Comments and docs are in Spanish** — this is the project convention

## Environment Variables

See `.env.example`. Key vars:
- `DATABASE_URL` — PostgreSQL connection for email logs
- `RESEND_API_KEY` — Resend email provider API key
- `SENDER_EMAIL` — From address for all emails
- `MAIL_SERVICE_API_KEY` — Shared secret for backend-to-service auth
- `JWT_SECRET` — Must match the backend's JWT secret (for tenant endpoint)
- `ALLOWED_ORIGINS` — Comma-separated CORS origins
- `MAIL_DAILY_LIMIT_DEFAULT` — Tope diario de correos por gimnasio (default 1000)
