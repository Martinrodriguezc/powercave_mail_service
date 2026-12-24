import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { trainerActivationMail, trainerInvitationMail, trainerVerificationMail, trainerWelcomeMail } from "./trainerMails";
import type { TrainerActivationMail, TrainerEmailVerificationMail, TrainerInvitationMail, TrainerWelcomeMail } from "../../domain/mail";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

const VERIFY: TrainerEmailVerificationMail = {
  to: "sofia@correo.cl",
  subject: "Verifica tu correo | Dashcore",
  userName: "Sofía",
  verificationLink: "https://app.test/auth/trainer/verify?token=abc",
  greetingName: "Sofía",
  expiresInMinutes: 1440,
};

const WELCOME: TrainerWelcomeMail = {
  to: "matias@correo.cl",
  subject: "",
  greetingName: "Matías",
  loginLink: "https://app.test/auth/trainer",
};

const INVITE: TrainerInvitationMail = {
  to: "matias@correo.cl",
  subject: "Box Pulso te invitó a su equipo | Dashcore",
  gymName: "Box Pulso",
  loginLink: "https://app.test/auth/trainer",
  greetingName: "Matías",
  inviterName: "Rodrigo Pizarro",
  gymAddress: "Ñuñoa",
};

describe("verificación de correo del entrenador", () => {
  test("diseño del demo con el enlace", () => {
    const mail = trainerVerificationMail(VERIFY);
    const t = text(mail.html);
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Sofía, confirma tu correo! 🔐");
    assert.match(t, /¡Hola, Sofía !/);
    assert.match(t, /Confirma tu correo/);
    assert.match(t, /Entra al enlace para terminar de crear tu cuenta en la App Trainer\./);
    assert.match(t, /Si no estás creando una cuenta, no hagas nada: sin este enlace nadie puede usar tu correo\./);
    assert.match(t, /Tu solicitud Cuenta sofia@correo\.cl Vence En 24 horas/);
    assert.match(mail.html, /href="https:\/\/app\.test\/auth\/trainer\/verify\?token=abc"[^>]*>Confirmar mi correo</);
    assert.match(t, /App Trainer/);
    assert.match(t, /alguien está creando una cuenta en la App Trainer con este correo\./);
    assert.match(t, /Dash Core Trainer/);
    assert.match(mail.html, /cid:dashcore_isotipo"/);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("menos de una hora se dice en minutos", () => {
    assert.match(text(trainerVerificationMail({ ...VERIFY, expiresInMinutes: 30 }).html), /Vence En 30 minutos/);
  });

  test("sin greetingName sigue la plantilla anterior con su asunto", () => {
    const mail = trainerVerificationMail({ ...VERIFY, greetingName: null });
    assert.equal(mail.redesigned, false);
    assert.equal(mail.subject, "Verifica tu correo | Dashcore");
    assert.match(mail.html, /token=abc/);
  });
});

describe("bienvenida del entrenador", () => {
  test("diseño del demo sin gimnasio", () => {
    const mail = trainerWelcomeMail(WELCOME);
    const t = text(mail.html);
    assert.equal(mail.subject, "¡Todo listo, Matías! Tu App Trainer ya está conectada 💪");
    assert.match(t, /Tu cuenta de entrenador quedó lista\./);
    assert.match(t, /ves tus clases de la semana , tomas asistencia , revisas las fichas de tus alumnos ¡y mucho más!/);
    assert.match(t, /Cuando un gimnasio te sume a su equipo, te llega la invitación a la app/);
    assert.match(mail.html, /href="https:\/\/app\.test\/auth\/trainer"[^>]*>Abrir la App Trainer</);
    assert.match(t, /Tu cuenta Rol Entrenador Correo matias@correo\.cl/);
    assert.doesNotMatch(t, /Gimnasio/);
    assert.match(t, /terminaste de crear tu cuenta de entrenador en la App Trainer\./);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("sin nombre saluda como entrenador", () => {
    assert.match(text(trainerWelcomeMail({ ...WELCOME, greetingName: null }).html), /¡Hola, entrenador !/);
  });
});

describe("invitación de un gimnasio al entrenador", () => {
  test("diseño del demo con quien invitó y la dirección", () => {
    const mail = trainerInvitationMail(INVITE);
    const t = text(mail.html);
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Matías, Box Pulso te invitó a la App Trainer! 💪");
    assert.match(t, /Te invitaron como entrenador a Box Pulso ?\./);
    assert.match(t, /Rodrigo Pizarro te sumó como entrenador ?\./);
    assert.match(mail.html, /<b[^>]*>Rodrigo Pizarro<\/b>/);
    assert.match(mail.html, /<b[^>]*>tomar asistencia<\/b>/);
    assert.match(t, /Dash Core Trainer/);
    assert.match(t, /Entra a la App Trainer y acepta la invitación para ver las clases de Box Pulso\./);
    assert.match(t, /Tu invitación Gimnasio Box Pulso · Ñuñoa Rol Entrenador Te invitó Rodrigo Pizarro/);
    assert.match(mail.html, /href="https:\/\/app\.test\/auth\/trainer"[^>]*>Ver la invitación</);
    assert.match(t, /Rodrigo Pizarro te invitó como entrenador a Box Pulso en DashCore\./);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("sin quien invitó ni dirección habla del gimnasio", () => {
    const t = text(trainerInvitationMail({ ...INVITE, inviterName: null, gymAddress: null }).html);
    assert.match(t, /Box Pulso te sumó como entrenador ?\./);
    assert.match(t, /Tu invitación Gimnasio Box Pulso Rol Entrenador/);
    assert.doesNotMatch(t, /Te invitó/);
    assert.match(t, /Box Pulso te invitó como entrenador a Box Pulso en DashCore\./);
  });

  test("sin greetingName sigue la plantilla anterior con su asunto", () => {
    const mail = trainerInvitationMail({ ...INVITE, greetingName: undefined });
    assert.equal(mail.redesigned, false);
    assert.equal(mail.subject, "Box Pulso te invitó a su equipo | Dashcore");
  });

  test("los nombres no inyectan HTML", () => {
    const html = trainerInvitationMail({ ...INVITE, inviterName: "<i>R</i>", gymName: "A&B $&" }).html;
    assert.doesNotMatch(html, /<i>R/);
    assert.match(html, /A&amp;B \$&amp;/);
  });
});

const ACTIVATE: TrainerActivationMail = {
  to: "matias@correo.cl",
  subject: "",
  gymName: "Box Pulso",
  activationLink: "https://app.test/auth/trainer/reset-password?token=abc",
  greetingName: "Matías",
  inviterName: "Rodrigo Pizarro",
  gymAddress: "Ñuñoa",
  mustAccept: false,
};

describe("un gimnasio creó la cuenta del entrenador", () => {
  test("lleva a crear la contraseña y no pide aceptar nada", () => {
    const mail = trainerActivationMail(ACTIVATE);
    const t = text(mail.html);
    assert.equal(mail.subject, "¡Matías, Box Pulso te sumó a su equipo! 💪");
    assert.match(t, /Box Pulso te sumó a su equipo ?\./);
    assert.match(t, /Rodrigo Pizarro te sumó como entrenador ?\./);
    assert.match(t, /Elige tu contraseña para entrar\./);
    assert.match(t, /Tu cuenta Gimnasio Box Pulso · Ñuñoa Rol Entrenador Correo matias@correo\.cl El link vence En 7 días/);
    assert.match(mail.html, /href="https:\/\/app\.test\/auth\/trainer\/reset-password\?token=abc"[^>]*>Crear mi contraseña</);
    assert.doesNotMatch(t, /acept/i);
    // La app todavía no existe: el correo lleva al portal web.
    assert.doesNotMatch(t, /App Trainer/);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("si la cuenta es de otro gimnasio, avisa que falta aceptar la invitación", () => {
    const mail = trainerActivationMail({ ...ACTIVATE, mustAccept: true });
    const t = text(mail.html);
    assert.equal(mail.subject, "¡Matías, Box Pulso te invitó a su equipo! 💪");
    assert.match(t, /Rodrigo Pizarro te invitó como entrenador ?\./);
    assert.doesNotMatch(t, /te sumó/);
    assert.match(t, /Elige tu contraseña, entra y acepta la invitación de Box Pulso\./);
  });

  test("sin nombre, quien invitó ni dirección", () => {
    const mail = trainerActivationMail({ ...ACTIVATE, greetingName: null, inviterName: null, gymAddress: null });
    const t = text(mail.html);
    assert.match(t, /¡Hola, entrenador !/);
    assert.match(t, /Box Pulso te sumó como entrenador ?\./);
    assert.match(t, /Gimnasio Box Pulso Rol Entrenador/);
  });

  test("los nombres no inyectan HTML", () => {
    const html = trainerActivationMail({ ...ACTIVATE, inviterName: "<i>R</i>", gymName: "A&B $&" }).html;
    assert.doesNotMatch(html, /<i>R/);
    assert.match(html, /A&amp;B \$&amp;/);
  });
});
