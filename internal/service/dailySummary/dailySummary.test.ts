import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  renderDailySummaryHTML,
  renderDailySummaryPreview,
  validateDailySummary,
  type DailySummaryMail,
} from "./dailySummary";

const summary = (extra: Partial<DailySummaryMail> = {}): DailySummaryMail => ({
  to: "rodrigo@boxpulso.cl",
  subject: "¡Rodrigo, así cerró el día en Box Pulso! 📊",
  gymName: "Box Pulso",
  greetingName: "Rodrigo",
  title: "Así cerró el día en Box Pulso.",
  body: "Este es tu resumen de hoy.",
  date: "2026-12-16",
  sales: { total: 835460, count: 25, lastWeekTotal: 518920, plans: 698000, store: 107460, dailyPasses: 30000 },
  clients: { entries: 87, newClients: 3 },
  expiredToday: { total: 1, rows: [{ name: "Matías González", plan: "Mensual" }] },
  expiringTomorrow: { total: 1, rows: [{ name: "Valentina Díaz", plan: "Mensual" }] },
  expiringWeek: 8,
  maintenances: {
    total: 3,
    rows: [
      { name: "Cinta Matrix T50", quantity: 1, condition: "maintenance", date: null, overdue: false },
      { name: "Elíptica Life Fitness", quantity: 1, condition: "broken", date: null, overdue: false },
      { name: "Remo Concept2", quantity: 4, condition: null, date: "2026-12-19", overdue: false },
    ],
  },
  ...extra,
});

const ASSETS = { isotipoSrc: "cid:dashcore_isotipo", backgroundSrc: "cid:mail_background" };
const render = (extra: Partial<DailySummaryMail> = {}) => renderDailySummaryHTML(summary(extra), ASSETS);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

describe("resumen diario", () => {
  test("saluda con el nombre y escribe el gimnasio del título en itálica", () => {
    const html = render();
    assert.match(html, /¡Hola, <em[^>]*>Rodrigo<\/em>!/);
    assert.match(html, /Así cerró el día en <em[^>]*>Box Pulso<\/em>\./);
    assert.match(text(html), /Este es tu resumen de hoy\./);
  });

  test("ventas con el conteo, la comparación y el desglose", () => {
    const t = text(render());
    assert.match(t, /Ventas de hoy \$835\.460/);
    assert.match(t, /25 ventas · 61% más que el miércoles pasado/);
    assert.match(t, /Planes \$698\.000 Tienda \$107\.460 Pases diarios \$30\.000/);
  });

  test("comparación hacia abajo, igual o sin semana pasada", () => {
    const sales = summary().sales!;
    assert.match(text(render({ sales: { ...sales, lastWeekTotal: 1000000 } })), /25 ventas · 16% menos que el miércoles pasado/);
    assert.match(text(render({ sales: { ...sales, lastWeekTotal: 835460 } })), /25 ventas · igual que el miércoles pasado/);
    const t = text(render({ sales: { ...sales, count: 1, lastWeekTotal: 0 } }));
    assert.match(t, /1 venta /);
    assert.doesNotMatch(t, /pasado/);
  });

  test("sin tienda ni pases diarios no dibuja esas filas", () => {
    const t = text(render({ sales: { ...summary().sales!, store: null, dailyPasses: 0 } }));
    assert.doesNotMatch(t, /Tienda/);
    assert.doesNotMatch(t, /Pases diarios/);
  });

  test("clientes y vencimientos de un día normal", () => {
    const t = text(render());
    assert.match(t, /Ingresos al gimnasio 87 Clientes nuevos 3/);
    assert.match(t, /Vence hoy Matías González Vence mañana Valentina Díaz Vencen esta semana 8 clientes/);
  });

  test("con varios vencimientos lista los nombres y el resto", () => {
    const t = text(
      render({
        expiredToday: { total: 2, rows: [{ name: "Matías González", plan: "" }, { name: "Diego Silva", plan: "" }] },
        expiringTomorrow: {
          total: 5,
          rows: ["Valentina Díaz", "Camila Rojas", "Tomás Araya", "Ana Pérez", "Luis Mora"].map((name) => ({ name, plan: "" })),
        },
        expiringWeek: 1,
      }),
    );
    assert.match(t, /Vencen hoy 2 clientes Matías González y Diego Silva/);
    assert.match(t, /Vencen mañana 5 clientes Valentina Díaz, Camila Rojas, Tomás Araya y 2 más/);
    assert.match(t, /Vencen esta semana 1 cliente/);
  });

  test("sin vencimientos no dibuja esas filas", () => {
    const t = text(render({ expiredToday: { total: 0, rows: [] }, expiringTomorrow: { total: 0, rows: [] }, expiringWeek: 0 }));
    assert.doesNotMatch(t, /Vence/);
  });

  test("mantenciones con estado, cantidad, fecha y atraso", () => {
    const t = text(render());
    assert.match(t, /Cinta Matrix T50 En mantención Elíptica Life Fitness Fuera de servicio Remo Concept2 \(×4\) Sábado 19/);
    const late = text(
      render({ maintenances: { total: 1, rows: [{ name: "Prensa", quantity: 1, condition: null, date: "2026-12-04", overdue: true }] } }),
    );
    assert.match(late, /Prensa Atrasada/);
  });

  test("sin mantenciones no dibuja el bloque", () => {
    assert.doesNotMatch(text(render({ maintenances: { total: 0, rows: [] } })), /Mantenciones/);
  });

  test("preheader con las ventas y los vencimientos de mañana", () => {
    assert.match(render(), /Vendiste \$835\.460, un 61% más que el miércoles pasado\. Un plan vence mañana\./);
    const many = render({ expiringTomorrow: { total: 5, rows: [] } });
    assert.match(many, /Cinco planes vencen mañana\./);
  });

  test("escapa el texto editable y los nombres", () => {
    const html = render({ body: "<b>hola</b>", greetingName: "<script>" });
    assert.doesNotMatch(html, /<b>hola<\/b>|<script>/);
    assert.match(html, /&lt;b&gt;hola&lt;\/b&gt;/);
  });

  test("el pie nombra al gimnasio y dónde se cambia", () => {
    assert.match(text(render()), /resumen diario de Box Pulso\. Lo cambias en Configuración › Mails automáticos\./);
  });

  test("el link solo acepta http(s)", () => {
    assert.match(render({ appUrl: "https://app.dashcore.cl" }), /href="https:\/\/app\.dashcore\.cl"/);
    assert.doesNotMatch(render({ appUrl: "javascript:alert(1)" }), /javascript:/);
  });

  test("un payload viejo, sin los datos nuevos, es válido y se dibuja", () => {
    const old: DailySummaryMail = { to: "a@b.cl", subject: "Resumen", title: "Tu resumen", body: "Hola", gymName: "Gym" };
    assert.equal(validateDailySummary(old), null);
    assert.match(renderDailySummaryHTML(old, ASSETS), /Tu resumen/);
  });

  test("un payload malformado no rompe el correo ni imprime NaN", () => {
    const html = renderDailySummaryHTML(
      {
        ...summary(),
        sales: { total: 1000 } as never,
        expiredToday: { total: 2, rows: {} } as never,
        maintenances: { total: 1, rows: "x" } as never,
      },
      ASSETS,
    );
    assert.doesNotMatch(html, /NaN/);
    assert.match(text(html), /Ventas de hoy \$1\.000/);
    assert.match(text(html), /Vencen hoy 2 clientes/);
  });

  test("el gimnasio va en itálica una sola vez y nunca dentro de una entidad", () => {
    const amp = render({ gymName: "amp", title: "R&D amp" });
    assert.match(amp, /R&amp;D <em[^>]*>amp<\/em>/);
    const twice = render({ gymName: "Box", title: "Box Box" });
    assert.equal((twice.match(/<em[^>]*>Box<\/em>/g) ?? []).length, 1);
  });

  test("la vista previa llena las variables y usa datos de ejemplo", () => {
    const preview = renderDailySummaryPreview({
      subject: "¡{nombre}, así cerró el día en {gimnasio}!",
      title: "Así cerró el día en {gimnasio}.",
      body: "Vendiste {ventas_hoy}.",
      gymName: "Box Pulso",
    });
    assert.equal(preview.subject, "¡Rodrigo, así cerró el día en Box Pulso!");
    assert.match(text(preview.html), /Vendiste \$835\.460\./);
    assert.match(preview.html, /src="data:image\/png;base64,/);
  });
});
