# POST /mail/send_trainer_activation

> Campos comunes de identidad de gimnasio, registro en `mail_logs` y tope diario: ver [`../_common.md`](../_common.md).

## Propósito
Un manager creó la cuenta de un entrenador. El correo lo lleva al portal web a elegir su contraseña. Al
guardarla, su correo queda verificado y ya está en el gimnasio. A quien ya activó su cuenta se le manda
[`send_trainer_invitation`](../send_trainer_invitation/README.md).

## Autenticación
API Key (header `X-API-Key`), middleware `requireApiKey`.

## Body
| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `to` | string | Sí | Destinatario. |
| `gymName` | string | Sí | Gimnasio que lo sumó. |
| `activationLink` | string | Sí | Link con el token de un solo uso. Vence en 7 días, como dice el correo. |
| `greetingName` | string \| null | No | Sin él saluda como "entrenador". |
| `inviterName` | string \| null | No | Quién lo sumó. Sin él, el texto habla del gimnasio. |
| `gymAddress` | string \| null | No | Se muestra como "{gimnasio} · {dirección}". |
| `mustAccept` | boolean | No | `true` si la cuenta la creó otro gimnasio: el texto pide aceptar la invitación al entrar. |

## Responses
- **200** `{ "message": "Trainer activation sent successfully" }`
- **400** `{ "message": "Missing required fields: to, gymName, activationLink" }`
- **429** tope diario del gimnasio, ver `_common.md`
- **500** `{ "message": "Error sending trainer activation", "error": "<detalle>" }`
