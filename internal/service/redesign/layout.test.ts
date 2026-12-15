import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { renderRedesignMail } from "./layout";

const html = () =>
  renderRedesignMail(
    {
      subject: "Asunto",
      preheader: "Pre",
      greetingName: "Camila",
      titleHtml: "Título",
      content: `<p class="lead" style="margin:0;color:#0e1015">Hola</p><table class="tk" style="background:#F4F5F7"><tr><td style="color:#d33a47;padding:0">Atrasada</td></tr></table>`,
      signatureSub: "App DashCore",
      footerNote: "Pie",
    },
    { isotipoSrc: "cid:i", backgroundSrc: "cid:b" },
  );

// Outlook (iOS, Android y web) en modo oscuro invierte los colores por su cuenta
// e ignora color-scheme. Con estas reglas el correo se ve claro, igual que en el resto.
describe("modo oscuro de Outlook", () => {
  test("cada texto y fondo con color lleva la clase que lo fija", () => {
    const h = html();
    assert.match(h, /<p class="lead ol-c-0e1015" style="margin:0;color:#0e1015">/);
    assert.match(h, /<table class="tk ol-bg-f4f5f7" style="background:#F4F5F7">/);
    assert.match(h, /<td class="ol-c-d33a47" style="color:#d33a47;padding:0">/);
    // El saludo sobre el fondo claro también.
    assert.match(h, /<h1 class="hello ol-c-0e1015"/);
  });

  test("el <style> trae las reglas de Outlook para cada color usado", () => {
    const h = html();
    assert.match(h, /\[data-ogsc\] \.ol-c-0e1015, \.ol-c-0e1015\[data-ogsc\] \{ color:#0e1015 !important; \}/);
    assert.match(h, /\[data-ogsb\] \.ol-bg-f4f5f7, \.ol-bg-f4f5f7\[data-ogsb\] \{ background-color:#f4f5f7 !important; \}/);
    assert.match(h, /\.ol-c-d33a47/);
  });

  test("no toca text-decoration-color ni colores dentro del texto", () => {
    const h = html();
    assert.doesNotMatch(h, /ol-c-b4bac5/);
  });
});
