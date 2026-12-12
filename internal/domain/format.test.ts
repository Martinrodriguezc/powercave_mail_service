import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_FORMAT, formatDateTime, formatLongDate, formatMoney, gymFormat } from "./format";

const AT = new Date("2026-12-12T15:30:00Z");
const MX = { currency: "MXN", locale: "es-MX", gymTimezone: "America/Mexico_City" };

// Caracterización de las fechas de hoy (Chile): multi-país no puede cambiarlas.
describe("fechas sin datos del gimnasio", () => {
  test("fecha larga en Santiago", () => {
    assert.equal(formatLongDate(AT), "12 de diciembre de 2026");
  });

  test("fecha y hora en Santiago", () => {
    assert.equal(formatDateTime(AT), "12 de diciembre de 2026 a las 12:30");
  });
});

describe("fechas de un gimnasio mexicano", () => {
  test("la hora es la de México", () => {
    assert.equal(formatDateTime(AT, gymFormat(MX)), "12 de diciembre de 2026 a las 09:30");
  });

  test("el día es el de México, no el de Santiago", () => {
    const lateNight = new Date("2026-12-13T04:30:00Z");
    assert.equal(formatLongDate(lateNight), "13 de diciembre de 2026");
    assert.equal(formatLongDate(lateNight, gymFormat(MX)), "12 de diciembre de 2026");
  });
});

// Los mismos casos que backend/src/utils/format.spec.ts, salvo el redondeo: aquí nunca se redondeó.
describe("formatMoney en CLP, igual que hoy", () => {
  for (const [amount, text] of [
    [35000, "$35.000"],
    [1500, "$1.500"],
    [999, "$999"],
    [0, "$0"],
    [1234567, "$1.234.567"],
    [1234.5, "$1.234,5"],
    [-35000, "$-35.000"],
  ] as const) {
    test(`${amount} → ${text}`, () => {
      assert.equal(formatMoney(amount), text);
      assert.equal(formatMoney(amount, gymFormat({ currency: "CLP", locale: "es-CL" })), text);
    });
  }
});

describe("formatMoney en otra moneda", () => {
  test("MXN con centavos", () => {
    assert.equal(formatMoney(1250.5, gymFormat(MX)), "$1,250.50");
  });

  test("PEN", () => {
    assert.equal(formatMoney(1250.5, gymFormat({ currency: "PEN", locale: "es-PE" })), "S/\u00a01,250.50");
  });
});

describe("gymFormat", () => {
  test("sin datos queda en Chile", () => {
    assert.deepEqual(gymFormat({}), DEFAULT_FORMAT);
    assert.deepEqual(gymFormat(undefined), DEFAULT_FORMAT);
    assert.deepEqual(DEFAULT_FORMAT, { currency: "CLP", locale: "es-CL", timeZone: "America/Santiago" });
  });

  test("lee los datos del gimnasio", () => {
    assert.deepEqual(gymFormat(MX), { currency: "MXN", locale: "es-MX", timeZone: "America/Mexico_City" });
  });

  test("un valor inválido cae en el de Chile, sin romper el correo", () => {
    assert.deepEqual(
      gymFormat({ currency: "pesos", locale: "no es un locale!", gymTimezone: "Marte/Base" }),
      DEFAULT_FORMAT,
    );
    assert.deepEqual(gymFormat({ currency: 12, locale: null, gymTimezone: "" }), DEFAULT_FORMAT);
  });
});
