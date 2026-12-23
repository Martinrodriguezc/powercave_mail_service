import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { managerVerificationMail } from "./managerVerification";
import type { ManagerEmailVerificationMail } from "../../domain/mail";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

const BASE: ManagerEmailVerificationMail = {
  to: "rodrigo@boxpulso.cl",
  subject: "",
  code: "482913",
  greetingName: "Rodrigo",
  expiresInMinutes: 10,
};

describe("verificación de correo del manager", () => {
  test("diseño del demo con el código", () => {
    const mail = managerVerificationMail(BASE);
    const t = text(mail.html);
    assert.equal(mail.subject, "¡Rodrigo, tu código es 482913! 🔐");
    assert.match(t, /Escríbelo en DashCore para terminar de crear tu cuenta\. Vence en 10 minutos\./);
    assert.match(t, /¡Hola, Rodrigo !/);
    assert.match(t, /Confirma tu correo/);
    assert.match(t, /Escribe este código en DashCore para terminar de crear tu cuenta\./);
    assert.match(t, /Si no estás creando una cuenta, no hagas nada: sin este código nadie puede usar tu correo\./);
    assert.match(t, /Tu código 482 913 Escríbelo en la pantalla de DashCore Cuenta rodrigo@boxpulso\.cl Vence En 10 minutos/);
    assert.match(t, /dashcore\.cl/);
    assert.match(t, /Te escribimos porque alguien está creando una cuenta en DashCore con este correo\./);
    assert.doesNotMatch(t, /Dash Core Trainer/);
    assert.match(mail.html, /cid:dashcore_isotipo"/);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("sin nombre saluda como equipo", () => {
    const mail = managerVerificationMail({ ...BASE, greetingName: null });
    assert.equal(mail.subject, "¡equipo, tu código es 482913! 🔐");
    assert.match(text(mail.html), /¡Hola, equipo !/);
  });

  test("sin vencimiento no muestra la fila Vence", () => {
    const t = text(managerVerificationMail({ ...BASE, expiresInMinutes: null }).html);
    assert.doesNotMatch(t, /Vence/);
  });

  test("los nombres no inyectan HTML", () => {
    const html = managerVerificationMail({ ...BASE, greetingName: "<i>R</i>" }).html;
    assert.doesNotMatch(html, /<i>R/);
    assert.match(html, /&lt;i&gt;R/);
  });
});
