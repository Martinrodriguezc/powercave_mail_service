import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { clientPasswordResetMail, passwordResetMail } from "./passwordReset";
import type { ClientPasswordResetMail, PasswordResetMail } from "../../domain/mail";

// 21:14 y 21:44 en Santiago (UTC-3 en diciembre).
const NOW = new Date("2026-12-23T00:14:00Z");
const EXPIRES = "2026-12-23T00:44:00Z";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

const LINK: PasswordResetMail = {
  to: "matias@correo.cl",
  subject: "Restablece tu contraseña",
  resetLink: "https://app.test/auth/trainer/reset-password?token=abc",
  greetingName: "Matías",
  product: "trainer",
  expiresAt: EXPIRES,
  expiresInMinutes: 60,
  gymTimezone: "America/Santiago",
};

const CODE: ClientPasswordResetMail = {
  to: "camila@correo.cl",
  subject: "Codigo de verificacion | Box Pulso",
  otp: "482913",
  gymName: "Box Pulso",
  greetingName: "Camila",
  expiresAt: EXPIRES,
  expiresInMinutes: 15,
  gymTimezone: "America/Santiago",
};

describe("recuperación de contraseña con enlace", () => {
  test("entrenador: diseño del demo con la App Trainer", () => {
    const mail = passwordResetMail(LINK, undefined, NOW);
    const t = text(mail.html);
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Matías, crea tu contraseña nueva! 🔑");
    assert.match(t, /¡Hola, Matías !/);
    assert.match(t, /Crea una contraseña nueva/);
    assert.match(t, /Pediste cambiar la contraseña de tu cuenta en la App Trainer\./);
    assert.match(t, /Si no fuiste tú, no hagas nada/);
    assert.match(t, /Tu solicitud Vence a las 21:44 El enlace dura 60 minutos/);
    assert.match(t, /Cuenta matias@correo\.cl Pedida Hoy a las 21:14/);
    assert.match(mail.html, /href="https:\/\/app\.test\/auth\/trainer\/reset-password\?token=abc"[^>]*>Crear contraseña nueva</);
    assert.match(t, /alguien pidió cambiar la contraseña de esta cuenta en la App Trainer\./);
    assert.match(t, /Dash Core Trainer/);
    assert.match(mail.html, /cid:dashcore_isotipo"/);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("equipo: habla de la cuenta DashCore", () => {
    const t = text(passwordResetMail({ ...LINK, product: "panel", greetingName: "Rodrigo" }, undefined, NOW).html);
    assert.match(t, /Pediste cambiar la contraseña de tu cuenta DashCore\./);
    assert.match(t, /dashcore\.cl/);
    assert.match(t, /alguien pidió cambiar la contraseña de esta cuenta en DashCore\./);
    assert.doesNotMatch(t, /Dash Core Trainer/);
  });

  test("si vence otro día lo dice", () => {
    const t = text(passwordResetMail({ ...LINK, expiresAt: "2026-12-23T03:30:00Z" }, undefined, NOW).html);
    assert.match(t, /Vence mañana a las 00:30/);
  });

  test("sin greetingName sigue la plantilla anterior con su asunto", () => {
    const mail = passwordResetMail({ ...LINK, greetingName: null }, undefined, NOW);
    assert.equal(mail.redesigned, false);
    assert.equal(mail.subject, "Restablece tu contraseña");
    assert.match(mail.html, /token=abc/);
  });

  test("los nombres no inyectan HTML", () => {
    const html = passwordResetMail({ ...LINK, greetingName: "<i>A&B</i>" }, undefined, NOW).html;
    assert.doesNotMatch(html, /<i>A/);
    assert.match(html, /&lt;i&gt;A&amp;B/);
  });
});

describe("recuperación de contraseña del cliente (código)", () => {
  test("muestra el código en vez del botón", () => {
    const mail = clientPasswordResetMail(CODE, undefined, NOW);
    const t = text(mail.html);
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Camila, crea tu contraseña nueva! 🔑");
    assert.match(t, /Pediste cambiar la contraseña de tu cuenta en la App DashCore\./);
    assert.match(t, /482913/);
    assert.match(t, /Escríbelo en la App DashCore/);
    assert.match(t, /Tu solicitud Vence a las 21:44 El código dura 15 minutos/);
    assert.match(t, /Cuenta camila@correo\.cl Pedida Hoy a las 21:14/);
    assert.doesNotMatch(t, /Crear contraseña nueva/);
    assert.match(t, /alguien pidió cambiar la contraseña de esta cuenta en la App DashCore\./);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("sin greetingName sigue la plantilla anterior con su asunto", () => {
    const mail = clientPasswordResetMail({ ...CODE, greetingName: undefined }, undefined, NOW);
    assert.equal(mail.redesigned, false);
    assert.equal(mail.subject, "Codigo de verificacion | Box Pulso");
    assert.match(mail.html, /482913/);
  });
});
