import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { composePaymentLinkHtml } from "../paymentLink";
import type { PaymentLinkMail } from "../../domain/mail";

const OLD: PaymentLinkMail = {
  to: "lucas@correo.cl",
  subject: "Link de pago | Box Pulso",
  clientName: "Lucas Pérez",
  paymentUrl: "https://pay.test/abc",
  amount: "$90.000",
  description: "Trimestral",
  providerName: "Mercado Pago",
  providerLogoUrl: "https://cdn.test/mp.svg",
  gymName: "Box Pulso",
  logoUrl: "https://cdn.test/logo.png",
  isRecurring: false,
};

// Caracterización: el link y el cobro de la UI antigua no cambian.
describe("link de pago de la UI antigua", () => {
  for (const isRecurring of [false, true]) {
    test(isRecurring ? "cobro automático" : "link de pago", (t) => {
      t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-15T15:00:00Z") });
      t.assert.snapshot(composePaymentLinkHtml({ ...OLD, isRecurring }));
    });
  }
});

import { paymentLinkMail } from "../paymentLink";
import { renderPaymentLinkHTML } from "./redesign";

const ASSETS = { isotipoSrc: "cid:dashcore_isotipo", backgroundSrc: "cid:mail_background" };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

const LINK: PaymentLinkMail = {
  ...OLD,
  greetingName: "Lucas",
  senderName: "Valentina Rojas",
  planName: "Trimestral",
  planDurationDays: 90,
  amountValue: 90000,
  gymAddress: "Ñuñoa",
  expiresAt: "2026-12-18T15:00:00.000Z",
};
const CHARGE: PaymentLinkMail = {
  ...LINK,
  isRecurring: true,
  greetingName: "Camila",
  planName: "Mensual Full",
  amountValue: 35000,
  providerName: "Flow",
  recurrence: "monthly",
  billingDay: 18,
  expiresAt: null,
};
const NOW = new Date("2026-12-15T15:00:00Z");

describe("link de pago con el diseño nuevo", () => {
  const html = (extra: Partial<PaymentLinkMail> = {}) => renderPaymentLinkHTML({ ...LINK, ...extra }, ASSETS, NOW);

  test("saluda y pone el plan del título en itálica", () => {
    assert.match(html(), /¡Hola, <em[^>]*>Lucas<\/em>!/);
    assert.match(html(), /Paga tu plan <em[^>]*>Trimestral<\/em>\./);
  });

  test("dice quién lo mandó, en negrita", () => {
    assert.match(html(), /<b[^>]*>Valentina Rojas<\/b>, de Box Pulso, te mandó este link para pagar tu plan\./);
    assert.match(text(html({ senderName: null })), /Box Pulso te mandó este link para pagar tu plan\./);
    assert.match(text(html({ requestedByClient: true })), /Este es el link que pediste desde la App DashCore\./);
  });

  test("el bloque: monto, plan y duración, estado, gimnasio y validez", () => {
    const t = text(html());
    assert.match(t, /Por pagar \$90\.000 Plan Trimestral · 3 meses/);
    assert.match(t, /Estado Pendiente Gimnasio Box Pulso · Ñuñoa Link válido hasta Viernes 18 de diciembre/);
  });

  test("un link que vence hoy muestra la hora local", () => {
    // 15:30 en Santiago (UTC-3).
    assert.match(text(html({ expiresAt: "2026-12-15T18:30:00.000Z" })), /Link válido hasta Hoy hasta las 15:30/);
  });

  test("con varios ítems habla de la compra", () => {
    const t = text(html({ planName: null, planDurationDays: null, itemsLabel: "Mensual Full, Matrícula" }));
    assert.match(html({ planName: null, itemsLabel: "Mensual Full, Matrícula" }), /Paga tu <em[^>]*>compra<\/em>\./);
    assert.match(t, /Por pagar \$90\.000 Mensual Full, Matrícula/);
  });

  test("el botón lleva al link y muestra el monto", () => {
    assert.match(html(), /href="https:\/\/pay\.test\/abc"[^>]*>Pagar \$90\.000</);
    assert.doesNotMatch(html({ paymentUrl: "javascript:alert(1)" }), /javascript:/);
  });

  test("firma, pie y preheader", () => {
    const h = html();
    assert.match(text(h), /Equipo DashCore Pagos de Box Pulso/);
    assert.match(text(h), /Te escribimos porque Box Pulso te envió un link de pago a este correo\./);
    assert.match(h, /Tu plan Trimestral por \$90\.000\. Pagas en línea con tarjeta de crédito o débito\./);
  });

  test("escapa los datos", () => {
    const h = html({ senderName: "<script>", planName: "<i>", greetingName: "<b>x</b>" });
    assert.doesNotMatch(h, /<script>|<i>|<b>x<\/b>/);
  });
});

describe("solicitud de cobro automático con el diseño nuevo", () => {
  const html = (extra: Partial<PaymentLinkMail> = {}) => renderPaymentLinkHTML({ ...CHARGE, ...extra }, ASSETS, NOW);

  test("título, quién lo mandó y cómo funciona", () => {
    assert.match(html(), /Activa tu <em[^>]*>cobro mensual<\/em>\./);
    const t = text(html());
    assert.match(t, /Valentina Rojas , de Box Pulso, te invitó a pagar tu plan con cobro automático\./);
    assert.match(t, /Si después quieres pausarlo o cancelarlo, lo pides en el gimnasio\./);
  });

  test("el bloque: monto, plan, estado, día de cobro y proveedor", () => {
    const t = text(html());
    assert.match(t, /Cobro mensual \$35\.000 Plan Mensual Full · Box Pulso/);
    assert.match(t, /Estado Por aceptar Se cobra El 18 de cada mes Tarjeta en Flow/);
  });

  test("sin día de cobro o sin intervalo mensual: el próximo cobro o nada", () => {
    const t = text(html({ recurrence: "weekly", billingDay: null, nextChargeDate: "2026-12-22" }));
    assert.match(html({ recurrence: "weekly" }), /Activa tu <em[^>]*>cobro automático<\/em>\./);
    assert.match(t, /Se cobra Próximo cobro Martes 22 de diciembre/);
    assert.doesNotMatch(text(html({ billingDay: null, nextChargeDate: null })), /Se cobra/);
  });

  test("botón y pie del cobro", () => {
    assert.match(html(), /href="https:\/\/pay\.test\/abc"[^>]*>Registrar mi tarjeta</);
    assert.match(text(html()), /Te escribimos porque Box Pulso te envió una solicitud de cobro automático a este correo\./);
  });
});

describe("qué correo sale", () => {
  // Candado de la UI nueva: el backend manda los datos nuevos (amountValue) solo a gyms con newUi.
  test("sin los datos nuevos: el correo de siempre con su asunto", () => {
    for (const isRecurring of [false, true]) {
      const mail = paymentLinkMail({ ...OLD, isRecurring });
      assert.equal(mail.redesigned, false);
      assert.equal(mail.subject, OLD.subject);
      assert.equal(mail.html, composePaymentLinkHtml({ ...OLD, isRecurring }));
    }
  });

  test("un socio sin nombre igual recibe el diseño nuevo, saludado como socio", () => {
    const mail = paymentLinkMail({ ...LINK, greetingName: null });
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Aquí está tu link para pagar en Box Pulso! 💳");
    assert.match(mail.html, /¡Hola, <em[^>]*>socio<\/em>!/);
  });

  test("con greetingName: el diseño nuevo y su asunto", () => {
    assert.equal(paymentLinkMail(LINK).subject, "¡Lucas, aquí está tu link para pagar en Box Pulso! 💳");
    assert.equal(paymentLinkMail(CHARGE).subject, "¡Camila, activa tu cobro mensual en Box Pulso! 💳");
    assert.equal(paymentLinkMail(LINK).redesigned, true);
  });
});
