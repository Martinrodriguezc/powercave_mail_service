import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { guestTrialConfirmationMail } from "../guestTrial";
import type { GuestTrialConfirmationMail } from "../../domain/mail";

const BASE: GuestTrialConfirmationMail = {
  to: "ignacia@correo.cl",
  subject: "Tu clase de prueba en Box Pulso está confirmada",
  guestName: "Ignacia",
  className: "CrossFit",
  classDate: "miércoles 23 de diciembre",
  classTime: "18:00",
  classEndTime: "19:00",
  trainerName: "Rodrigo Pizarro",
  changesUntil: "martes 22 de diciembre",
  gymAddress: "Av. Irarrázaval, Ñuñoa",
  cancelUrl: "https://app.test/trial/booking/tok",
  gymName: "Box Pulso",
  logoUrl: "https://cdn.test/logo.png",
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

describe("confirmación de clase de prueba", () => {
  test("con changesUntil usa el diseño del demo", () => {
    const mail = guestTrialConfirmationMail(BASE);
    const t = text(mail.html);
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Listo, Ignacia! Tu clase de prueba en Box Pulso está reservada 🎉");
    assert.match(t, /CrossFit el miércoles 23 de diciembre a las 18:00\. Puedes cancelarla hasta el martes 22 de diciembre\./);
    assert.match(t, /¡Hola, Ignacia !/);
    assert.match(t, /¡Te esperamos en tu clase de prueba !/);
    assert.match(t, /Tu reserva en Box Pulso quedó confirmada\./);
    assert.match(t, /Tu clase Miércoles 23 de diciembre 18:00 a 19:00/);
    assert.match(t, /Clase CrossFit Entrenador Rodrigo Pizarro Dónde Av\. Irarrázaval, Ñuñoa Cancelar hasta Martes 22 de diciembre/);
    assert.match(mail.html, /href="https:\/\/app\.test\/trial\/booking\/tok"[^>]*>Cancelar la reserva</);
    assert.doesNotMatch(t, /Cambiar la clase/);
    assert.match(t, /Reservas de Box Pulso/);
    assert.match(t, /Te escribimos porque reservaste una clase de prueba en Box Pulso con este correo\./);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("sin entrenador, dirección ni hora de término no muestra esas partes", () => {
    const t = text(
      guestTrialConfirmationMail({ ...BASE, trainerName: null, gymAddress: null, classEndTime: null }).html,
    );
    assert.doesNotMatch(t, /Entrenador|Dónde| a 19:00/);
    assert.match(t, /Miércoles 23 de diciembre 18:00 Clase CrossFit Cancelar hasta/);
  });

  test("sin changesUntil sigue la plantilla anterior con su asunto", () => {
    const mail = guestTrialConfirmationMail({ ...BASE, changesUntil: null });
    assert.equal(mail.redesigned, false);
    assert.equal(mail.subject, BASE.subject);
    assert.doesNotMatch(mail.html, /está reservada/);
  });

  test("los datos no inyectan HTML", () => {
    const html = guestTrialConfirmationMail({ ...BASE, guestName: "<i>", className: "A&B $&", trainerName: "<b>x</b>" }).html;
    assert.doesNotMatch(html, /<i>|<b>x/);
    assert.match(html, /A&amp;B \$&amp;/);
  });
});
