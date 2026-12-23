# POST /mail/send_manager_email_verification

> Campos comunes de identidad de gimnasio, registro en `mail_logs` y tope diario: ver [`../_common.md`](../_common.md).

## Propósito
Manda el código de 6 dígitos para confirmar el correo al crear una cuenta en DashCore (paso "Verifica tu correo" del registro por cuenta propia, `/signup`). Diseño del demo `correos/cuenta/verificacion-manager.html`.

**Todavía nadie lo llama:** el backend del registro no existe. Queda listo para cuando exista.

## Autenticación
- Mecanismo: API Key (header `X-API-Key`)
- Middleware: `requireApiKey`

## Request

### Body
| Campo | Tipo | Requerido | Validación / descripción |
|---|---|---|---|
| `to` | `string` | Sí | Correo de la cuenta que se está creando. |
| `code` | `string` | Sí | Exactamente 6 dígitos (`/^\d{6}$/`). Va en el asunto ("¡Rodrigo, tu código es 482913! 🔐") y en el cuerpo agrupado de a 3 ("482 913"). |
| `greetingName` | `string \| null` | No | Nombre para el saludo y el asunto. Sin él, "equipo". |
| `expiresInMinutes` | `number \| null` | No | Vigencia del código. Se muestra como "En 10 minutos" / "En 1 hora". Sin él, no aparece la fila "Vence". Tiene que coincidir con la vigencia real del backend. |

No lleva gimnasio: la cuenta se está creando, así que se registra como correo de plataforma (`resolveMailContext`).

Ver `request.json`.

## Responses

### 200 OK
`{ "message": "Manager email verification sent successfully" }`

### 400 Bad Request
Falta `to` o `code` no son 6 dígitos.
`{ "message": "Missing or invalid fields: to, code (6 digits)" }`

### 429
Tope diario de correos alcanzado (ver `_common.md`).

### 500 Internal Server Error
`{ "message": "Error sending manager email verification", "error": "<detalle>" }`

## Efectos secundarios
- Registra el envío en `mail_logs` con `mailType: "manager_email_verification"`.
- Async: responde después de que Resend acepta el correo.

## Implementación
- `internal/service/managerVerification/managerVerification.ts` (`managerVerificationMail`, función pura) y `sendManagerEmailVerificationEmail` en `internal/service/credentials.ts`.
- Siempre el diseño nuevo: es un correo nuevo, sin plantilla anterior.
