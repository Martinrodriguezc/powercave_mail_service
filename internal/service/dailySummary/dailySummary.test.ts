import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { renderDailySummaryHTML, validateDailySummary, type DailySummaryMail } from "./dailySummary";

const summary = (extra: Partial<DailySummaryMail> = {}): DailySummaryMail => ({
  to: "dueno@gym.test",
  subject: "Resumen",
  gymName: "Gym Test",
  title: "Tu resumen",
  body: "Hola\nVentas de hoy: $35.000",
  expiringTomorrow: { total: 1, rows: [{ name: "Ana", plan: "Mensual" }] },
  ...extra,
});

const ASSETS = { gymLogoSrc: null, dashcoreLogoSrc: "cid:dashcore_logo_light" };

// Caracterización: sin idioma del gimnasio, el HTML tiene que quedar idéntico al de hoy.
describe("resumen diario sin datos del gimnasio", () => {
  test("con la fecha ISO", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-12T15:30:00Z") });
    t.assert.snapshot(renderDailySummaryHTML(summary({ date: "2026-12-12" }), ASSETS));
  });

  test("sin la fecha ISO (hoy en Santiago)", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-13T02:30:00Z") });
    t.assert.snapshot(renderDailySummaryHTML(summary(), ASSETS));
  });

  // Los idiomas regionales en español escriben igual esta fecha: en-US prueba que se usa el del payload.
  test("la fecha sale en el idioma regional del gimnasio", () => {
    const html = renderDailySummaryHTML(summary({ date: "2026-12-12", locale: "en-US" }), ASSETS);
    assert.match(html, />Saturday, December 12</);
  });

  test("un payload viejo, sin moneda ni idioma, es válido", () => {
    assert.equal(validateDailySummary(summary()), null);
  });
});
