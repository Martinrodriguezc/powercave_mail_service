import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { staffWelcomeMail } from "../staffWelcome";
import type { StaffWelcomeMail } from "../../domain/mail";

const BASE: StaffWelcomeMail = {
  to: "vale@correo.cl",
  subject: "Bienvenido a Box Pulso",
  userName: "Valentina Rojas",
  greetingName: "Valentina",
  gymName: "Box Pulso",
  loginLink: "https://app.test/auth",
  logoUrl: "https://cdn.test/logo.png",
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

describe("bienvenida al staff", () => {
  test("con greetingName usa el diseño del demo", () => {
    const mail = staffWelcomeMail(BASE);
    const t = text(mail.html);
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Todo listo, Valentina! Tu cuenta de Staff ya está activa 🎉");
    assert.match(t, /¡Hola, Valentina !/);
    assert.match(t, /Tu cuenta de Staff en Box Pulso quedó lista\./);
    assert.match(t, /registrar los ingresos de los clientes, vender planes y productos de la tienda, revisar tus turnos ¡y mucho más!/);
    assert.match(t, /pregúntale a la IA en el inicio/);
    assert.match(mail.html, /href="https:\/\/app\.test\/auth"[^>]*>Abrir DashCore</);
    assert.match(t, /Tu cuenta Gimnasio Box Pulso Rol Staff Correo vale@correo\.cl/);
    assert.match(t, /Te escribimos porque terminaste de crear tu cuenta de Staff en Box Pulso\./);
    assert.match(mail.html, /cid:dashcore_isotipo"/);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("sin greetingName sigue la plantilla anterior con su asunto", () => {
    const mail = staffWelcomeMail({ ...BASE, greetingName: null });
    assert.equal(mail.redesigned, false);
    assert.equal(mail.subject, "Bienvenido a Box Pulso");
    assert.match(text(mail.html), /Hola Valentina Rojas/);
  });

  test("los nombres no inyectan HTML", () => {
    const html = staffWelcomeMail({ ...BASE, greetingName: "<i>", gymName: "A&B $&" }).html;
    assert.doesNotMatch(html, /<i>/);
    assert.match(html, /A&amp;B \$&amp;/);
  });
});
