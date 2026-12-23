import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { managerWelcomeMail } from "../managerWelcome";
import type { ManagerWelcomeMail } from "../../domain/mail";

const BASE: ManagerWelcomeMail = {
  to: "rodrigo@boxpulso.cl",
  subject: "Bienvenido a Box Pulso",
  userName: "Rodrigo Pizarro",
  greetingName: "Rodrigo",
  gymName: "Box Pulso",
  serviceStartDate: "14-12-2026",
  freeMonthEndsAt: "13-01-2027",
  loginLink: "https://app.test/auth",
  logoUrl: "https://cdn.test/logo.png",
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

describe("bienvenida al manager", () => {
  test("con greetingName usa el diseño del demo", () => {
    const mail = managerWelcomeMail(BASE);
    const t = text(mail.html);
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Listo, Rodrigo! Box Pulso ya está en DashCore 🎉");
    assert.match(t, /Esto es lo que vas a encontrar al entrar\./);
    assert.match(t, /¡Hola, Rodrigo !/);
    assert.match(t, /Box Pulso ya está en DashCore\./);
    assert.match(t, /Ya creaste la cuenta del gimnasio\. Desde hoy tienes en un mismo lugar las ventas , los clientes , las clases , los pagos ¡y mucho más!/);
    assert.match(t, /Como eres Manager , ves todo, incluidas las finanzas, las métricas y la configuración\./);
    assert.match(t, /los invitas desde Equipo\./);
    assert.match(mail.html, /href="https:\/\/app\.test\/auth"[^>]*>Abrir DashCore</);
    assert.match(t, /Tu cuenta Gimnasio Box Pulso Rol Manager Correo rodrigo@boxpulso\.cl/);
    assert.doesNotMatch(t, /Tu plan|Plan Pro|Primer cobro/);
    assert.match(t, /Te escribimos porque creaste una cuenta en DashCore con rodrigo@boxpulso\.cl\./);
    assert.match(mail.html, /cid:dashcore_isotipo"/);
    assert.doesNotMatch(mail.html, /\{\{/);
  });

  test("con la prueba gratis del registro muestra hasta cuándo dura", () => {
    const t = text(managerWelcomeMail({ ...BASE, trialEndsAt: "30-12-2026" }).html);
    assert.match(t, /Prueba gratis Hasta el 30-12-2026/);
    assert.doesNotMatch(text(managerWelcomeMail(BASE).html), /Prueba gratis/);
  });

  test("sin greetingName sigue la plantilla anterior con su asunto", () => {
    const mail = managerWelcomeMail({ ...BASE, greetingName: null });
    assert.equal(mail.redesigned, false);
    assert.equal(mail.subject, "Bienvenido a Box Pulso");
    assert.match(text(mail.html), /Rodrigo Pizarro/);
    assert.match(text(mail.html), /13-01-2027/);
  });

  test("los nombres no inyectan HTML", () => {
    const html = managerWelcomeMail({ ...BASE, greetingName: "<i>", gymName: "A&B $&" }).html;
    assert.doesNotMatch(html, /<i>/);
    assert.match(html, /A&amp;B \$&amp;/);
  });
});
