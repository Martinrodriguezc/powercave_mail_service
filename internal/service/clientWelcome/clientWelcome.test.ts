import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { composeClientWelcomeHtml, clientWelcomeSubject } from "../clientWelcome";
import type { ClientWelcomeMail } from "../../domain/mail";

const BASE: ClientWelcomeMail = {
  to: "camila@correo.cl",
  subject: "",
  greetingName: "Camila",
  gymName: "Box Pulso",
  planName: "Mensual Full",
  endDate: "2027-01-18",
  payInApp: true,
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

describe("bienvenida al cliente (diseño del demo)", () => {
  test("saluda, dice a qué gimnasio quedó vinculada y muestra su plan", () => {
    const html = composeClientWelcomeHtml(BASE);
    const t = text(html);
    assert.match(t, /¡Hola, Camila !/);
    assert.match(t, /Tu App DashCore ya está vinculada a Box Pulso \./);
    assert.match(t, /Usaste el código de Box Pulso , así que tu cuenta ya está conectada al gimnasio\./);
    assert.match(t, /reservas tus clases , revisas tu plan, entras al gimnasio con tu QR ¡y mucho más!/);
    assert.match(t, /Cuando quieras renovar tu plan, lo pagas desde la misma app\./);
    assert.match(t, /Tu cuenta Gimnasio Box Pulso Plan Mensual Full Vence 18 de enero/);
    assert.match(t, /Te escribimos porque vinculaste tu cuenta de la App DashCore a Box Pulso\./);
    assert.doesNotMatch(html, /class="lnk"/);
    assert.match(html, /cid:dashcore_isotipo"/);
    assert.doesNotMatch(html, /\{\{/);
  });

  test("asunto con el nombre y el gimnasio", () => {
    assert.equal(clientWelcomeSubject(BASE), "¡Camila, Box Pulso ya está en tu App DashCore! 🔥");
    assert.equal(clientWelcomeSubject({ ...BASE, greetingName: null }), "¡Box Pulso ya está en tu App DashCore! 🔥");
  });

  test("sin plan ni pago en la app: no promete lo que no hay", () => {
    const t = text(composeClientWelcomeHtml({ ...BASE, planName: null, endDate: null, payInApp: false, greetingName: null }));
    assert.match(t, /¡Hola, socio !/);
    assert.doesNotMatch(t, /Plan |Vence/);
    assert.doesNotMatch(t, /renovar tu plan/);
    assert.match(t, /Tu cuenta Gimnasio Box Pulso/);
  });

  test("una fecha inválida no se muestra y los nombres no inyectan HTML", () => {
    const html = composeClientWelcomeHtml({ ...BASE, endDate: "mañana", gymName: "A&B $&", planName: "<b>x</b>" });
    assert.doesNotMatch(text(html), /Vence/);
    assert.match(html, /A&amp;B \$&amp;/);
    assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
  });
});
