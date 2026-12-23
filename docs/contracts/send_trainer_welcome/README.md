# POST /mail/send_trainer_welcome

> Campos comunes de identidad de gimnasio, registro en `mail_logs` y tope diario: ver [`../_common.md`](../_common.md).

## Propósito
Bienvenida al entrenador cuando termina de crear su cuenta: al verificar el correo o al entrar por primera vez con Google. Diseño del demo `correos/bienvenida/trainer.html`, sin gimnasio (todavía no tiene uno).

El backend lo manda una sola vez por cuenta (`sendTrainerWelcomeOnce`, marca `PlatformUser.welcomeEmailSentAt`).

## Autenticación
- Mecanismo: API Key (header `X-API-Key`)
- Middleware: `requireApiKey`

## Request

### Body
| Campo | Tipo | Requerido | Validación / descripción |
|---|---|---|---|
| `to` | `string` | Sí | Correo del entrenador. |
| `loginLink` | `string` | Sí | URL del botón "Abrir la App Trainer". |
| `greetingName` | `string \| null` | No | Nombre para el saludo y el asunto. Sin él, "entrenador". |

Ver `request.json`.

## Responses

### 200 OK
`{ "message": "Trainer welcome sent successfully" }`

### 400 Bad Request
`{ "message": "Missing required fields: to, loginLink" }`

### 500 Internal Server Error
`{ "message": "Error sending trainer welcome", "error": "<detalle>" }`

## Efectos secundarios
- Registra el envío en `mail_logs` con `mailType: "trainer_welcome"`.

## Implementación
- `trainerWelcomeMail` en `internal/service/trainerMails/trainerMails.ts` y `sendTrainerWelcomeEmail` en `internal/service/trainerAccount.ts`. Siempre el diseño nuevo.
