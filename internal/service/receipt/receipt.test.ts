import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { receiptSubject, renderReceiptHTML, renderReceiptPreview, validateReceipt, type ReceiptMail } from "./receipt";

const ASSETS = { isotipoSrc: "cid:dashcore_isotipo", backgroundSrc: "cid:mail_background" };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const NOW = new Date("2026-12-15T21:40:00Z");

const PLAN = { kind: "plan" as const, label: "Mensual Full", amount: 35000, quantity: 1 };
const WHEY = { kind: "store" as const, label: "Proteína Whey 2 lb", amount: 38990, quantity: 1 };
const BARS = { kind: "store" as const, label: "Barra proteica", amount: 5000, quantity: 2 };

const base = (extra: Partial<ReceiptMail> = {}): ReceiptMail => ({
  to: "camila@correo.cl",
  subject: "",
  gymName: "Box Pulso",
  gymAddress: "Ñuñoa",
  greetingName: "Camila",
  items: [PLAN],
  total: 35000,
  methods: ["Débito"],
  // 18:32 en Santiago (UTC-3) del 15.
  paidAt: "2026-12-15T21:32:00.000Z",
  validUntil: "2027-01-15",
  ...extra,
});
const render = (extra: Partial<ReceiptMail> = {}) => renderReceiptHTML(base(extra), ASSETS, NOW);

describe("comprobante de plan", () => {
  test("título, cuerpo, asunto y preheader del plan", () => {
    const h = render();
    assert.match(h, /Tu plan en <em[^>]*>Box Pulso<\/em> ya está activo\./);
    assert.match(text(h), /Gracias por tu compra\. Ya puedes entrar con tu QR desde la App DashCore\./);
    assert.equal(receiptSubject(base()), "¡Listo, Camila! Tu plan en Box Pulso ya está activo 🎉");
    assert.match(h, /Pagaste \$35\.000 por el plan Mensual Full\. Vale hasta el viernes 15 de enero\./);
  });

  test("el bloque: total, medio y hora, ítem, vigencia y gimnasio", () => {
    const t = text(render());
    assert.match(t, /Total pagado \$35\.000 Débito · Hoy a las 18:32/);
    assert.match(t, /Plan Mensual Full \$35\.000 Válido hasta Viernes 15 de enero Gimnasio Box Pulso · Ñuñoa/);
  });

  test("sin botón ni número de compra", () => {
    const h = render();
    assert.doesNotMatch(h, /class="lnk"|N° de compra/);
  });
});

describe("comprobante de tienda", () => {
  const store = { items: [WHEY, BARS], total: 48990, methods: ["Crédito"], validUntil: null };

  test("título, cuerpo, asunto y preheader de la tienda", () => {
    const h = render(store);
    assert.match(h, /Gracias por tu compra en <em[^>]*>Box Pulso<\/em>\./);
    assert.match(text(h), /Aquí tienes el detalle de lo que compraste en la tienda del gimnasio\./);
    assert.equal(receiptSubject(base(store)), "¡Gracias por tu compra, Camila! 🛍️");
    assert.match(h, /Pagaste \$48\.990 en la tienda de Box Pulso\. Aquí está el detalle\./);
  });

  test("un plan con cantidad también la muestra", () => {
    const t = text(render({ items: [{ ...PLAN, amount: 70000, quantity: 2 }], total: 70000 }));
    assert.match(t, /Plan Mensual Full \(×2\) \$70\.000/);
  });

  test("los productos con su cantidad y sin vigencia", () => {
    const t = text(render(store));
    assert.match(t, /Proteína Whey 2 lb \$38\.990 Barra proteica \(×2\) \$5\.000/);
    assert.doesNotMatch(t, /Válido hasta/);
  });
});

describe("comprobante mixto", () => {
  const mixed = {
    items: [PLAN, { kind: "enrollment" as const, label: "Matrícula", amount: 10000, quantity: 1 }, WHEY],
    total: 83990,
    methods: ["Efectivo", "Débito"],
  };

  test("un solo correo con el plan, la matrícula y la tienda", () => {
    const h = render(mixed);
    assert.match(h, /Gracias por tu compra en <em[^>]*>Box Pulso<\/em>\./);
    const t = text(h);
    assert.match(t, /Tu plan ya está activo y aquí tienes el detalle de todo lo que compraste\./);
    assert.match(t, /Total pagado \$83\.990 Efectivo \+ Débito · Hoy a las 18:32/);
    assert.match(t, /Plan Mensual Full \$35\.000 Matrícula \$10\.000 Proteína Whey 2 lb \$38\.990 Válido hasta Viernes 15 de enero/);
    assert.equal(receiptSubject(base(mixed)), "¡Gracias por tu compra, Camila! 🛍️");
  });

  test("sin plan (matrícula sola o con tienda): agradece la compra, sin decir que hay un plan activo", () => {
    const t = text(render({ items: [{ kind: "enrollment", label: "Matrícula", amount: 10000, quantity: 1 }], total: 10000, validUntil: null }));
    assert.match(t, /Aquí tienes el detalle de tu compra\./);
    assert.doesNotMatch(t, /plan ya está activo/);
  });
});

describe("cobro mensual automático", () => {
  const monthly = { recurring: true, methods: ["Mercado Pago"] };

  test("dice que se renovó y por qué le escribimos", () => {
    const h = render(monthly);
    assert.match(h, /Se renovó tu plan en <em[^>]*>Box Pulso<\/em>\./);
    const t = text(h);
    assert.match(t, /Cobramos tu plan con el cobro automático\. Tu plan sigue activo\./);
    assert.match(t, /Te escribimos porque tienes el cobro automático activado en Box Pulso\./);
    assert.match(h, /Cobramos \$35\.000 por tu plan Mensual Full\. Vale hasta el viernes 15 de enero\./);
  });
});

describe("datos y seguridad", () => {
  test("un pago de otro día va con fecha", () => {
    assert.match(text(render({ paidAt: "2026-12-13T15:00:00.000Z" })), /Débito · Domingo 13 de diciembre/);
  });

  test("pie de una compra", () => {
    assert.match(text(render()), /Te escribimos porque compraste en Box Pulso con este correo\./);
    assert.match(text(render()), /Equipo DashCore Pagos de Box Pulso/);
  });

  test("escapa los datos", () => {
    const h = render({ items: [{ kind: "store", label: "<script>", amount: 1, quantity: 1 }], greetingName: "<b>x</b>", methods: ["<i>"] });
    assert.doesNotMatch(h, /<script>|<b>x<\/b>|<i>/);
  });

  test("valida lo mínimo para mandar", () => {
    assert.equal(validateReceipt(base()), null);
    assert.match(validateReceipt({ ...base(), items: [] }) ?? "", /items/);
    assert.match(validateReceipt({ ...base(), to: "" }) ?? "", /to/);
  });

  test("la vista previa usa el comprobante mixto de ejemplo", () => {
    const p = renderReceiptPreview("Box Pulso");
    assert.equal(p.subject, "¡Gracias por tu compra, Camila! 🛍️");
    assert.match(text(p.html), /Plan Mensual Full/);
    assert.match(p.html, /src="data:image\/png;base64,/);
  });
});
