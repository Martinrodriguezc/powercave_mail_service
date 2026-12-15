import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { composeClientAppInvitationHtml, invitationMail } from "../credentials";
import { renderClientAppInvitationHTML } from "./appInvitation";
import type { ClientAppInvitationMail } from "../../domain/mail";

const OLD: Omit<ClientAppInvitationMail, "subject"> = {
  to: "camila.rojas@gmail.com",
  tempPassword: "Xk2-9pQr",
  gymName: "Box Pulso",
  gymSlug: "box-pulso",
  logoUrl: "https://cdn.test/logo.png",
  dashcoreLogoUrl: "https://cdn.test/dashcore.png",
  appLogoUrl: "https://cdn.test/app.png",
  appStoreBadgeUrl: "https://cdn.test/as.png",
  googlePlayBadgeUrl: "https://cdn.test/gp.png",
  appStoreLink: "https://apps.apple.com/cl/app/x",
  googlePlayLink: "https://play.google.com/store/apps/details?id=x",
};

// Caracterización: la invitación de la UI antigua no cambia.
describe("invitación de la UI antigua", () => {
  test("HTML de hoy", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-15T15:00:00Z") });
    t.assert.snapshot(composeClientAppInvitationHtml(OLD));
  });
});

const ASSETS = { isotipoSrc: "https://cdn.test/isotipo.png", backgroundSrc: "https://cdn.test/fondo.jpg" };
const NEW = { ...OLD, greetingName: "Camila", gymAddress: "Ñuñoa", isotipoUrl: ASSETS.isotipoSrc, backgroundUrl: ASSETS.backgroundSrc };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

describe("invitación a la App con el diseño nuevo", () => {
  const html = () => renderClientAppInvitationHTML(NEW, ASSETS);

  test("saluda y pone el gimnasio del título en itálica", () => {
    assert.match(html(), /¡Hola, <em[^>]*>Camila<\/em>!/);
    assert.match(html(), /<em[^>]*>Box Pulso<\/em> te invitó a la App DashCore\./);
  });

  test("texto neutro, sin clases ni pagos", () => {
    const t = text(html());
    assert.match(t, /Con la app entras al gimnasio con tu QR, revisas tu plan y mucho más\./);
    assert.match(t, /Descárgala y entra con este correo y la contraseña temporal\. La app te pedirá crear tu propia contraseña\./);
    // El código del gimnasio es opcional en la app: no va.
    assert.doesNotMatch(t, /[Cc]ódigo|box-pulso/);
    assert.doesNotMatch(t, /clases|pagas/);
  });

  test("el bloque: la contraseña temporal en grande, el gimnasio y el correo", () => {
    const t = text(html());
    assert.match(t, /Tu contraseña temporal Xk2-9pQr La app te pedirá cambiarla al entrar/);
    assert.match(t, /Gimnasio Box Pulso · Ñuñoa Tu correo camila\.rojas@gmail\.com/);
  });

  test("links a las dos tiendas", () => {
    assert.match(html(), /href="https:\/\/apps\.apple\.com\/cl\/app\/x"[^>]*>Descargar en App Store/);
    assert.match(html(), /href="https:\/\/play\.google\.com\/store\/apps\/details\?id=x"[^>]*>Google Play/);
  });

  test("las imágenes van por URL, sin adjuntos", () => {
    assert.match(html(), /src="https:\/\/cdn\.test\/isotipo\.png"/);
    assert.match(html(), /url\('https:\/\/cdn\.test\/fondo\.jpg'\)/);
    assert.doesNotMatch(html(), /cid:/);
  });

  test("preheader, firma y pie", () => {
    const h = html();
    assert.match(h, /Descarga la app y entra con este correo y tu contraseña temporal\./);
    assert.match(text(h), /Equipo DashCore App DashCore/);
    assert.match(text(h), /Te escribimos porque Box Pulso te registró con este correo para invitarte a la App DashCore\./);
  });

  test("escapa los datos", () => {
    const h = renderClientAppInvitationHTML({ ...NEW, gymName: "<b>Gym</b>", tempPassword: "<x>", greetingName: "<i>" }, ASSETS);
    assert.doesNotMatch(h, /<b>Gym<\/b>|<x>|<i>/);
  });

  test("un link de tienda que no es http(s) no se dibuja", () => {
    const h = renderClientAppInvitationHTML({ ...NEW, appStoreLink: "javascript:alert(1)" }, ASSETS);
    assert.doesNotMatch(h, /javascript:/);
  });
});

describe("qué invitación sale", () => {
  test("con nombre e isotipo: el diseño nuevo y su asunto", () => {
    const mail = invitationMail(NEW);
    assert.equal(mail.subject, "¡Camila, Box Pulso te invitó a la App DashCore! 📲");
    assert.match(mail.html, /te invitó a la App DashCore/);
  });

  test("sin nombre: el asunto sin nombre", () => {
    assert.equal(invitationMail({ ...NEW, greetingName: null }).subject, "¡Box Pulso te invitó a la App DashCore! 📲");
  });

  // Candado de la UI nueva: el backend solo manda estos datos a gyms con newUi.
  test("el asunto usa el mismo nombre de gimnasio que el cuerpo", () => {
    assert.equal(invitationMail({ ...NEW, gymName: "  Box Pulso " }).subject, "¡Camila, Box Pulso te invitó a la App DashCore! 📲");
  });

  test("sin isotipo, sin fondo o sin los datos nuevos: la invitación de siempre", () => {
    for (const opts of [OLD, { ...NEW, isotipoUrl: null }, { ...NEW, backgroundUrl: null }]) {
      const mail = invitationMail(opts);
      assert.equal(mail.subject, "Bienvenido a la app | Box Pulso");
      assert.equal(mail.html, composeClientAppInvitationHtml(opts));
    }
  });
});
