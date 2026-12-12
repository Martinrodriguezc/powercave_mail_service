import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { formatDateTime, formatLongDate } from "./format";

const AT = new Date("2026-12-12T15:30:00Z");

// Caracterización de las fechas de hoy (Chile): multi-país no puede cambiarlas.
describe("fechas sin datos del gimnasio", () => {
  test("fecha larga en Santiago", () => {
    assert.equal(formatLongDate(AT), "12 de diciembre de 2026");
  });

  test("fecha y hora en Santiago", () => {
    assert.equal(formatDateTime(AT), "12 de diciembre de 2026 a las 12:30");
  });
});
