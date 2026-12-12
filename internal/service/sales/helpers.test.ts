import { test } from "node:test";
import assert from "node:assert/strict";

import type { DailySalesReportMail } from "../../domain/mail";
import { renderDailySalesReportHTML } from "./helpers";

export const salesReport = (extra: Partial<DailySalesReportMail> = {}): DailySalesReportMail => ({
  to: "dueno@gym.test",
  subject: "Reporte",
  gymName: "Gym Test",
  reportDate: "12/12/2026",
  totalRevenue: 1270234.5,
  planSales: {
    sales: [
      { clientName: "Ana", planName: "Mensual", amount: 35000, time: "09:15" },
      { clientName: "Beto", planName: "Anual", amount: 1234000, time: "10:40" },
    ],
    totalAmount: 1269000,
  },
  foodSales: {
    sales: [{ clientName: "Carla", foodName: "Barra", amount: 1234.5, time: "11:05" }],
    totalAmount: 1234.5,
  },
  merchandiseSales: { sales: [], totalAmount: 0 },
  ...extra,
});

// Caracterización: sin moneda ni idioma, el HTML tiene que quedar idéntico al de hoy.
test("reporte diario de ventas sin moneda (CLP de hoy)", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-12T15:30:00Z") });
  t.assert.snapshot(renderDailySalesReportHTML(salesReport()));
});

test("reporte diario de ventas de un gimnasio mexicano", () => {
  const html = renderDailySalesReportHTML(
    salesReport({
      currency: "MXN",
      locale: "es-MX",
      totalRevenue: 1250.5,
      planSales: { sales: [{ clientName: "Ana", planName: "Mensual", amount: 1250.5, time: "09:15" }], totalAmount: 1250.5 },
      foodSales: { sales: [], totalAmount: 0 },
    }),
  );
  assert.equal(html.match(/\$1,250\.50/g)?.length, 3);
  assert.doesNotMatch(html, /\$1\.250,5/);
});
