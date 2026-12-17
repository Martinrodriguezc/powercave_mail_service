# POST /mail/send_staff_invitation

> Campos comunes de identidad de gimnasio, registro en `mail_logs` y tope diario: ver [`../_common.md`](../_common.md).

## Propósito
Invita a una cuenta de staff recién creada (o a la que se le reenvía el acceso) a crear su contraseña. Solo lo usan los gimnasios con UI nueva. Los demás siguen con `send_platform_user_credentials`.

## Autenticación
- API Key (header `X-API-Key`), middleware `requireApiKey`.

## Body
| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `to` | `string` | Sí | Correo del staff. |
| `inviteLink` | `string` | Sí | `${FRONTEND_URL}/auth/invite?token=<raw>`. Botón "Crear mi contraseña". Vale 7 días. |
| `gymName` | `string \| null` | No | Título del correo y frase principal. Sin él, el título es "DashCore". |
| `inviterName` | `string \| null` | No | Quién invitó. Sin él la frase es "Te invitaron al equipo de {gymName}." |
| `logoUrl` | `string \| null` | No | Logo del gimnasio como inline CID. |

`gymName` e `inviterName` se escapan antes de interpolarse.

## Responses
- 200 `{ "message": "Staff invitation email sent successfully" }`
- 400 `{ "message": "Missing required fields: to, inviteLink" }`
- 401/403 por API Key, 429 por tope diario (ver `_common.md`), 500 si falla el envío.
