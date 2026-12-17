# POST /mail/send_staff_invitation

> Campos comunes de identidad de gimnasio, registro en `mail_logs` y tope diario: ver [`../_common.md`](../_common.md).

## Propósito
Invita a una cuenta de staff recién creada (o a la que se le reenvía el acceso) a crear su contraseña. Solo lo usan los gimnasios con UI nueva. Los demás siguen con `send_platform_user_credentials`.

## Autenticación
- API Key (header `X-API-Key`), middleware `requireApiKey`.

## Body
| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `to` | `string` | Sí | Correo del staff. Va destacado en el recuadro "Tu invitación". |
| `inviteLink` | `string` | Sí | `${FRONTEND_URL}/auth/invite?token=<raw>`. Link "Crear mi contraseña". Vale 7 días. |
| `greetingName` | `string \| null` | No | Nombre del staff para el saludo y el asunto. Sin él, "¡Hola, equipo!". |
| `gymName` | `string \| null` | No | Título, fila "Gimnasio" y asunto. Sin él, "Te invitaron a un equipo en DashCore." |
| `inviterName` | `string \| null` | No | Quién invitó: frase principal y fila "Te invitó". Sin él, "Te sumaron como Staff". |

Usa el diseño del demo (`correos/invitacion/staff.html`) con `renderRedesignMail`: fondo e isotipo por CID, sin logo del gimnasio (un `logoUrl` se ignora). El asunto lo arma el servicio: "¡{greetingName}, te invitaron al equipo de {gymName}! 🙌". Todos los textos se escapan.

## Responses
- 200 `{ "message": "Staff invitation email sent successfully" }`
- 400 `{ "message": "Missing required fields: to, inviteLink" }`
- 401/403 por API Key, 429 por tope diario (ver `_common.md`), 500 si falla el envío.
