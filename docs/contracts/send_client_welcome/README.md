# POST /mail/send_client_welcome

> Campos comunes de identidad de gimnasio, registro en `mail_logs` y tope diario: ver [`../_common.md`](../_common.md).

## Propósito
Bienvenida al socio que activó la App DashCore, es decir, que cambió su contraseña temporal por primera vez. Solo gimnasios con UI nueva. Usa el diseño del demo (`correos/bienvenida/cliente.html`) sin botón, porque la app no tiene un enlace que se pueda abrir desde el correo.

## Autenticación
- API Key (header `X-API-Key`), middleware `requireApiKey`.

## Body
| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `to` | `string` | Sí | Correo del socio. |
| `gymName` | `string` | Sí | Título, frase principal, fila "Gimnasio" y asunto. |
| `greetingName` | `string \| null` | No | Saludo y asunto. Sin él, "¡Hola, socio!". |
| `planName` | `string \| null` | No | Fila "Plan" del plan vigente. |
| `endDate` | `string \| null` | No | Día local de término, `YYYY-MM-DD`. Fila "Vence" ("18 de enero"). Una fecha inválida no se muestra. |
| `payInApp` | `boolean` | No | Con `true` agrega "Cuando quieras renovar tu plan, lo pagas desde la misma app." |

Todos los textos se escapan.

## Responses
- 200 `{ "message": "Client welcome email sent successfully" }`
- 400 `{ "message": "Missing required fields: to, gymName" }`
- 401/403 por API Key, 429 por tope diario (ver `_common.md`), 500 si falla el envío.
