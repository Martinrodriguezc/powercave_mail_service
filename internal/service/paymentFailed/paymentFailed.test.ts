import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { composePaymentFailedHtml } from "../paymentFailed";
import type { PaymentFailedMail } from "../../domain/mail";

const OLD: PaymentFailedMail = {
  to: "camila@correo.cl",
  subject: "Tu pago no se pudo procesar | Box Pulso",
  clientName: "Camila",
  planName: "Mensual Full",
  amount: "$35.000",
  providerName: "Mercado Pago",
  reason: "Fondos insuficientes",
  willRetry: true,
  gymName: "Box Pulso",
  logoUrl: "https://cdn.test/logo.png",
};

// Caracterización: el aviso de la UI antigua no cambia.
describe("cobro rechazado de la UI antigua", () => {
  for (const willRetry of [true, false]) {
    test(willRetry ? "con reintento" : "sin reintento", (t) => {
      t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-15T15:00:00Z") });
      t.assert.snapshot(composePaymentFailedHtml({ ...OLD, willRetry }));
    });
  }
});

import { paymentFailedMail } from "../paymentFailed";
import { renderPaymentFailedHTML } from "./redesign";

const ASSETS = { isotipoSrc: "cid:dashcore_isotipo", backgroundSrc: "cid:mail_background" };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const NOW = new Date("2026-12-15T15:00:00Z");
const NEW: PaymentFailedMail = {
  ...OLD,
  greetingName: "Camila",
  amountValue: 35000,
  recurrence: "monthly",
  // 06:00 en Santiago (UTC-3) del mismo día.
  chargedAt: "2026-12-15T09:00:00.000Z",
  planEndDate: "2026-12-18",
};

describe("cobro rechazado con el diseño nuevo", () => {
  const html = (extra: Partial<PaymentFailedMail> = {}) => renderPaymentFailedHTML({ ...NEW, ...extra }, ASSETS, NOW);

  test("saluda y titula", () => {
    assert.match(html(), /¡Hola, <em[^>]*>Camila<\/em>!/);
    assert.match(html(), /No pudimos cobrar <em[^>]*>tu plan<\/em>\./);
  });

  test("con reintento: revisar la tarjeta y, si prefiere, pagar en el gimnasio", () => {
    const t = text(html());
    assert.match(t, /Hoy intentamos cobrar tu plan de Box Pulso y el cobro fue rechazado\. Mercado Pago lo volverá a intentar en los próximos días: revisa que tu tarjeta tenga cupo y esté vigente\./);
    assert.match(t, /Si prefieres, puedes pagar tu plan directamente en el gimnasio\./);
  });

  test("sin reintento: pagar en el gimnasio o pedir un link", () => {
    const t = text(html({ willRetry: false }));
    assert.match(t, /Para seguir entrenando sin cortes, paga tu plan en el gimnasio o pide un nuevo link de pago\./);
    assert.doesNotMatch(t, /volverá a intentar/);
  });

  test("el bloque: monto, plan, estado en rojo, motivo, intento y vencimiento", () => {
    const h = html();
    const t = text(h);
    assert.match(t, /Cobro mensual \$35\.000 Plan Mensual Full · Box Pulso/);
    assert.match(t, /Estado Rechazado Motivo Fondos insuficientes Intento Hoy a las 06:00 Tu plan vence Viernes 18 de diciembre/);
    assert.match(h, /color:#d33a47[^>]*>Rechazado</);
  });

  test("sin motivo ni vencimiento, sin esas filas; un intento de otro día va con fecha", () => {
    const t = text(html({ reason: null, planEndDate: null, chargedAt: "2026-12-13T12:00:00.000Z" }));
    assert.doesNotMatch(t, /Motivo|Tu plan vence/);
    assert.match(t, /Intento Domingo 13 de diciembre/);
    // El texto no dice "hoy" si el intento fue otro día.
    assert.match(t, /El domingo 13 de diciembre intentamos cobrar tu plan de Box Pulso/);
    assert.doesNotMatch(t, /Hoy intentamos/);
  });

  test("un plan que ya terminó dice que venció", () => {
    const t = text(html({ planEndDate: "2026-12-14" }));
    assert.match(t, /Tu plan venció Lunes 14 de diciembre/);
    assert.doesNotMatch(t, /Tu plan vence/);
  });

  test("cobro no mensual: cobro automático", () => {
    assert.match(text(html({ recurrence: "other" })), /Cobro automático \$35\.000/);
  });

  test("sin link, sin botón de pagar", () => {
    assert.doesNotMatch(html(), /class="lnk|Pagar \$/);
  });

  describe("con link de pago", () => {
    const PAY = "https://www.flow.cl/app/web/pay.php?token=tok";

    test("botón Pagar con el monto, apuntando al link", () => {
      const h = html({ payUrl: PAY });
      assert.match(h, /<a class="lnk[^"]*" href="https:\/\/www\.flow\.cl\/app\/web\/pay\.php\?token=tok"[^>]*>Pagar \$35\.000<\/a>/);
    });

    test("sin reintento: págalo desde el link", () => {
      const t = text(html({ payUrl: PAY, willRetry: false }));
      assert.match(t, /Págalo desde este link para seguir entrenando sin cortes\./);
      assert.doesNotMatch(t, /pide un nuevo link de pago/);
    });

    test("con reintento: lo vuelve a intentar o págalo ahora", () => {
      const t = text(html({ payUrl: PAY }));
      assert.match(t, /Mercado Pago lo volverá a intentar en los próximos días\. Si prefieres no esperar, págalo ahora desde este link\./);
      assert.doesNotMatch(t, /directamente en el gimnasio/);
    });

    test("el preheader invita a pagar", () => {
      assert.match(html({ payUrl: PAY }), /No pudimos cobrar tu plan Mensual Full de \$35\.000\. Págalo desde el link para seguir entrenando\./);
    });

    test("un link que no es https no se muestra", () => {
      for (const payUrl of ["javascript:alert(1)", "http://flow.cl/pay", "  "]) {
        assert.doesNotMatch(html({ payUrl }), /class="lnk|Pagar \$/);
      }
    });

    test("escapa el link", () => {
      const h = html({ payUrl: 'https://flow.cl/pay?a=1&b="x"' });
      assert.match(h, /href="https:\/\/flow\.cl\/pay\?a=1&amp;b=&quot;x&quot;"/);
    });
  });

  test("firma, pie y preheader", () => {
    const h = html();
    assert.match(text(h), /Equipo DashCore Pagos de Box Pulso/);
    assert.match(text(h), /Te escribimos porque tienes el cobro automático activado en Box Pulso\./);
    assert.match(h, /No pudimos cobrar tu plan Mensual Full de \$35\.000\. Revisa tu tarjeta para seguir entrenando\./);
  });

  test("escapa los datos", () => {
    const h = html({ planName: "<script>", reason: "<i>", greetingName: "<b>x</b>" });
    assert.doesNotMatch(h, /<script>|<i>|<b>x<\/b>/);
  });
});

describe("qué aviso sale", () => {
  // Candado de la UI nueva: el backend manda amountValue solo a gyms con newUi.
  test("sin amountValue: el de siempre, con su asunto", () => {
    const mail = paymentFailedMail(OLD);
    assert.equal(mail.redesigned, false);
    assert.equal(mail.subject, OLD.subject);
    assert.equal(mail.html, composePaymentFailedHtml(OLD));
  });

  test("con amountValue: el diseño nuevo y su asunto", () => {
    const mail = paymentFailedMail(NEW);
    assert.equal(mail.redesigned, true);
    assert.equal(mail.subject, "¡Camila, revisa tu tarjeta para seguir entrenando! 💳");
    assert.equal(paymentFailedMail({ ...NEW, greetingName: null }).subject, "¡Revisa tu tarjeta para seguir entrenando! 💳");
  });
});
