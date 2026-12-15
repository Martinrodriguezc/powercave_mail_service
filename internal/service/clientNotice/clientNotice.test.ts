import { describe, test } from "node:test";

import { renderClientNoticeHTML, type ClientNoticeKind } from "./clientNotice";

const OLD_ASSETS = { gymLogoSrc: "cid:Box_Pulso_logo", dashcoreLogoSrc: "cid:dashcore_logo_light" };

// Caracterización de la plantilla del primer rediseño: la usa te extrañamos y, sin los datos nuevos, por vencer y vencido.
describe("avisos que todavía no migran", () => {
  for (const kind of ["expired", "inactive"] as ClientNoticeKind[]) {
    test(kind, (t) => {
      t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-15T15:00:00Z") });
      t.assert.snapshot(
        renderClientNoticeHTML(
          { title: "Te estamos esperando", body: "Hola Camila,\n\nTu plan Mensual venció." },
          { kind, gymName: "Box Pulso", ctaUrl: "https://app.dashcore.cl" },
          OLD_ASSETS,
        ),
      );
    });
  }
});

import assert from "node:assert/strict";
import { renderClientNoticePreview, renderPlanNoticeHTML, type ClientNotice } from "./clientNotice";

const ASSETS = { isotipoSrc: "cid:dashcore_isotipo", backgroundSrc: "cid:mail_background" };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

const expiring = (extra: Partial<ClientNotice> = {}): ClientNotice => ({
  to: "camila@correo.cl",
  subject: "¡No pares ahora, Camila! Tu plan vence en 3 días 💪",
  title: "Tu plan vence en 3 días.",
  body: "Si lo renuevas antes de que venza, sigues reservando tus clases.\n\nLo pagas desde la App DashCore en un par de toques.",
  greetingName: "Camila",
  planName: "Mensual Full",
  endDate: "2026-12-18",
  price: 35000,
  daysLeft: 3,
  ...extra,
});
const REQUEST = { kind: "expiring" as const, gymName: "Box Pulso", gymAddress: "Ñuñoa" };
const render = (extra: Partial<ClientNotice> = {}, request: Record<string, unknown> = {}) =>
  renderPlanNoticeHTML(expiring(extra), { ...REQUEST, ...request }, ASSETS);

describe("aviso de plan por vencer", () => {
  test("saluda con el nombre y pone los días del título en itálica", () => {
    const html = render();
    assert.match(html, /¡Hola, <em[^>]*>Camila<\/em>!/);
    assert.match(html, /Tu plan vence en <em[^>]*>3 días<\/em>\./);
  });

  test("el primer párrafo va destacado y el resto normal", () => {
    const html = render();
    assert.match(html, /<p class="lead[^"]*"[^>]*>Si lo renuevas/);
    assert.match(html, /<p class="p[ "][^>]*>Lo pagas desde la App/);
  });

  test("el bloque de tu plan: último día, plan, renovación y gimnasio", () => {
    const t = text(render());
    assert.match(t, /Tu plan Viernes 18 de diciembre Último día de tu plan/);
    assert.match(t, /Plan Mensual Full Renovación \$35\.000 Gimnasio Box Pulso · Ñuñoa/);
  });

  test("el plan y el gimnasio pueden partirse en líneas; los montos no", () => {
    const html = render({}, { gymAddress: "Av. Providencia 1234, Providencia, Santiago" });
    assert.match(html, /word-break:break-word">Box Pulso · Av\. Providencia 1234/);
    assert.match(html, /white-space:nowrap">\$35\.000/);
  });

  test("sin precio ni dirección no dibuja esas partes", () => {
    const t = text(render({ price: null }, { gymAddress: null }));
    assert.doesNotMatch(t, /Renovación/);
    assert.match(t, /Gimnasio Box Pulso /);
    assert.doesNotMatch(t, /Box Pulso ·/);
  });

  test("preheader, firma y pie", () => {
    const html = render();
    assert.match(html, /Renuévalo desde la App DashCore y sigue reservando tus clases sin cortar la racha\./);
    assert.match(text(html), /Equipo DashCore App DashCore/);
    assert.match(text(html), /Te escribimos porque tu plan en Box Pulso vence en 3 días\./);
    assert.match(text(render({ daysLeft: 1, title: "Tu plan vence en 1 día." })), /vence en 1 día\./);
  });

  test("no lleva botón ni links a las tiendas", () => {
    const html = render({}, { ctaUrl: "https://app.dashcore.cl", appStoreLink: "https://apps.apple.com/x" });
    assert.doesNotMatch(html, /app\.dashcore\.cl|apps\.apple\.com|play\.google\.com/);
  });

  test("escapa el texto editable y los datos", () => {
    const html = render({ body: "<b>hola</b>", planName: "<script>", greetingName: "<i>" });
    assert.doesNotMatch(html, /<b>hola<\/b>|<script>|<i>/);
  });

  test("un payload viejo, sin los datos nuevos, se dibuja sin el bloque", () => {
    const old: ClientNotice = { to: "a@b.cl", subject: "s", title: "Tu plan vence pronto", body: "Hola" };
    const html = renderPlanNoticeHTML(old, { kind: "expiring", gymName: "Box Pulso" }, ASSETS);
    const t = text(html);
    assert.match(t, /Tu plan vence pronto/);
    assert.doesNotMatch(t, /Último día/);
    assert.match(html, /¡Hola, <em[^>]*>socio<\/em>!/);
    assert.match(t, /Te escribimos porque tu plan en Box Pulso está por vencer\./);
  });

  test("datos malformados no rompen el aviso", () => {
    const html = render(
      { greetingName: 123 as never, endDate: "2026-13-45", price: "35000" as never },
      { gymAddress: {} as never },
    );
    assert.match(html, /¡Hola, <em[^>]*>socio<\/em>!/);
    assert.doesNotMatch(text(html), /Último día|Renovación|NaN|Invalid/);
  });

  test("la itálica no parte un número más largo", () => {
    const html = render({ title: "Te quedan 13 días, o sea 3 días." });
    assert.match(html, /Te quedan 13 días, o sea <em[^>]*>3 días<\/em>\./);
  });

  test("la vista previa usa el diseño nuevo con datos de ejemplo", () => {
    const preview = renderClientNoticePreview({
      kind: "expiring",
      subject: "¡No pares ahora, {nombre}! Tu plan vence en {dias} días 💪",
      title: "Tu plan vence en {dias} días.",
      body: "Tu plan {plan} vence pronto.",
      gymName: "Box Pulso",
    });
    assert.equal(preview.subject, "¡No pares ahora, Camila! Tu plan vence en 3 días 💪");
    const t = text(preview.html);
    assert.match(preview.html, /Tu plan vence en <em[^>]*>3 días<\/em>\./);
    assert.match(t, /Plan Mensual Full Renovación \$35\.000/);
    assert.match(preview.html, /src="data:image\/png;base64,/);
  });
});

describe("aviso de plan vencido", () => {
  const expired = (extra: Partial<ClientNotice> = {}) =>
    renderPlanNoticeHTML(
      expiring({
        subject: "¡Camila, te guardamos el lugar en Box Pulso! 🏋️",
        title: "Tu plan venció ayer.",
        body: "Renuévalo desde la App DashCore y vuelves a reservar tus clases de inmediato.\n\nSi prefieres cambiarte a otro plan, también lo eliges desde la app.",
        daysLeft: null,
        ...extra,
      }),
      { ...REQUEST, kind: "expired" },
      ASSETS,
    );

  // Se manda el día después del último día del plan: el socio ya no puede entrar.
  test("pone ayer en itálica y muestra el último día del plan", () => {
    const html = expired();
    assert.match(html, /Tu plan venció <em[^>]*>ayer<\/em>\./);
    assert.match(text(html), /Tu plan Viernes 18 de diciembre Último día de tu plan/);
    assert.match(text(html), /Plan Mensual Full Renovación \$35\.000 Gimnasio Box Pulso · Ñuñoa/);
  });

  test("preheader, firma y pie de vencida", () => {
    const html = expired();
    assert.match(html, /Tu plan venció ayer\. Renuévalo desde la App DashCore y vuelve cuando quieras\./);
    assert.match(text(html), /Equipo DashCore App DashCore/);
    assert.match(text(html), /Te escribimos porque tu plan en Box Pulso venció ayer\./);
  });

  test("con un título propio sin ayer, no marca nada", () => {
    assert.doesNotMatch(expired({ title: "Te extrañamos" }), /<em[^>]*>[^<]*<\/em>\./);
  });

  test("marca ayer como palabra entera, sin importar mayúsculas", () => {
    assert.match(expired({ title: "Ayer venció tu plan." }), /<em[^>]*>Ayer<\/em> venció tu plan\./);
    assert.doesNotMatch(expired({ title: "Los ayeres." }), /<em[^>]*>ayer/i);
  });

  test("la vista previa de vencida usa el diseño nuevo", () => {
    const preview = renderClientNoticePreview({
      kind: "expired",
      subject: "¡{nombre}, te guardamos el lugar en {gimnasio}! 🏋️",
      title: "Tu plan venció ayer.",
      body: "Renuévalo.",
      gymName: "Box Pulso",
    });
    assert.equal(preview.subject, "¡Camila, te guardamos el lugar en Box Pulso! 🏋️");
    assert.match(preview.html, /Tu plan venció <em[^>]*>ayer<\/em>\./);
    assert.match(text(preview.html), /Último día de tu plan Plan Mensual Full/);
  });
});

describe("aviso te extrañamos", () => {
  const inactive = (extra: Partial<ClientNotice> = {}, request: Record<string, unknown> = {}) =>
    renderPlanNoticeHTML(
      {
        to: "camila@correo.cl",
        subject: "¡Camila, te extrañamos en Box Pulso! 👋",
        title: "Hace 7 días que no te vemos.",
        body: "Tu plan sigue activo, así que solo falta que vuelvas.\n\nTe esperamos en Box Pulso cuando quieras.",
        greetingName: "Camila",
        planName: "Trimestral",
        endDate: "2027-02-02",
        lastVisit: "2026-12-08",
        daysAway: 7,
        ...extra,
      },
      { ...REQUEST, kind: "inactive", ...request },
      ASSETS,
    );

  test("pone los días sin venir en itálica", () => {
    assert.match(inactive(), /Hace <em[^>]*>7 días<\/em> que no te vemos\./);
  });

  test("el bloque: activo hasta, plan, última visita y gimnasio, sin renovación", () => {
    const t = text(inactive({ price: 35000 }));
    assert.match(t, /Tu plan Martes 2 de febrero Tu plan sigue activo hasta este día/);
    assert.match(t, /Plan Trimestral Última visita Martes 8 de diciembre Gimnasio Box Pulso · Ñuñoa/);
    assert.doesNotMatch(t, /Renovación/);
  });

  test("si nunca vino, no dibuja la última visita ni dice que dejó de venir", () => {
    const t = text(inactive({ lastVisit: null }));
    assert.doesNotMatch(t, /Última visita/);
    assert.doesNotMatch(t, /llevas/);
    assert.match(t, /Te escribimos porque tu plan en Box Pulso sigue activo\./);
  });

  test("preheader neutro, firma y pie", () => {
    const html = inactive();
    assert.match(html, /Tu plan sigue activo\. Te esperamos en Box Pulso\./);
    assert.doesNotMatch(html, /clases/);
    assert.match(text(html), /Equipo DashCore App DashCore/);
    assert.match(text(html), /Te escribimos porque llevas 7 días sin ir a Box Pulso y tu plan sigue activo\./);
    assert.match(text(inactive({ daysAway: null })), /Te escribimos porque tu plan en Box Pulso sigue activo\./);
  });

  test("la vista previa usa el diseño nuevo con datos de ejemplo", () => {
    const preview = renderClientNoticePreview({
      kind: "inactive",
      subject: "¡{nombre}, te extrañamos en {gimnasio}! 👋",
      title: "Hace {dias_sin_venir} días que no te vemos.",
      body: "Te esperamos.",
      gymName: "Box Pulso",
    });
    assert.equal(preview.subject, "¡Camila, te extrañamos en Box Pulso! 👋");
    assert.match(preview.html, /Hace <em[^>]*>7 días<\/em> que no te vemos\./);
    assert.match(text(preview.html), /Tu plan sigue activo hasta este día Plan Trimestral Última visita/);
  });
});

// Un backend anterior manda "por vencer" sin los datos nuevos: sigue saliendo con la plantilla anterior.
import { noticeMail } from "./clientNotice";
describe("despliegue en cualquier orden", () => {
  const request = { kind: "expiring" as const, gymName: "Box Pulso", logoUrl: "https://cdn.test/logo.png" };

  test("sin los datos nuevos, por vencer usa la plantilla anterior con el logo", () => {
    const mail = noticeMail({ to: "a@b.cl", subject: "s", title: "¡No pierdas tu ritmo!", body: "Hola Ana," }, request);
    assert.doesNotMatch(mail.html, /¡Hola, <em/);
    assert.equal(mail.logoUrl, "https://cdn.test/logo.png");
  });

  test("con los datos nuevos, el diseño nuevo sin logo", () => {
    const mail = noticeMail(expiring(), request);
    assert.match(mail.html, /¡Hola, <em[^>]*>Camila<\/em>!/);
    assert.equal(mail.logoUrl, undefined);
  });

  test("vencida: diseño nuevo con los datos nuevos, plantilla anterior sin ellos", () => {
    assert.match(noticeMail(expiring(), { ...request, kind: "expired" }).html, /¡Hola, <em/);
    const old = noticeMail({ to: "a@b.cl", subject: "s", title: "Te estamos esperando", body: "Hola" }, { ...request, kind: "expired" });
    assert.doesNotMatch(old.html, /¡Hola, <em/);
    assert.equal(old.logoUrl, "https://cdn.test/logo.png");
  });

  test("te extrañamos: diseño nuevo con los datos nuevos, plantilla anterior sin ellos", () => {
    assert.match(noticeMail(expiring(), { ...request, kind: "inactive" }).html, /¡Hola, <em/);
    const old = noticeMail({ to: "a@b.cl", subject: "s", title: "¿Volvemos?", body: "Hola" }, { ...request, kind: "inactive" });
    assert.doesNotMatch(old.html, /¡Hola, <em/);
  });
});
