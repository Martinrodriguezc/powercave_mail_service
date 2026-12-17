import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { composeStaffInvitationHtml, staffInvitationSubject } from "../staffInvitation";
import type { StaffInvitationMail } from "../../domain/mail";

const BASE: StaffInvitationMail = {
  to: "vale@correo.cl",
  subject: "ignorado",
  greetingName: "Valentina",
  inviteLink: "https://app.test/auth/invite?token=abc",
  gymName: "Box Pulso",
  inviterName: "Rodrigo Pizarro",
  logoUrl: null,
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

describe("invitación al equipo de staff (diseño del demo)", () => {
  test("saluda, dice quién invita y a qué gimnasio, y lleva el link para crear la contraseña", () => {
    const html = composeStaffInvitationHtml(BASE);
    const t = text(html);
    assert.match(t, /¡Hola, Valentina !/);
    assert.match(t, /Te invitaron al equipo de Box Pulso \./);
    assert.match(t, /Rodrigo Pizarro te sumó como Staff en DashCore/);
    assert.match(t, /Tu invitación vale@correo\.cl Con este correo entras a DashCore/);
    assert.match(t, /Gimnasio Box Pulso Rol Staff Te invitó Rodrigo Pizarro/);
    assert.match(html, /href="https:\/\/app\.test\/auth\/invite\?token=abc"/);
    assert.match(t, /Crear mi contraseña/);
    assert.match(t, /7 días/);
    assert.match(t, /Te escribimos porque Rodrigo Pizarro te invitó al equipo de Box Pulso en DashCore\./);
    assert.match(html, /cid:dashcore_isotipo"/);
    assert.match(html, /cid:mail_background/);
    assert.doesNotMatch(html, /\{\{/);
  });

  test("asunto con el nombre y el gimnasio", () => {
    assert.equal(staffInvitationSubject(BASE), "¡Valentina, te invitaron al equipo de Box Pulso! 🙌");
    assert.equal(staffInvitationSubject({ ...BASE, greetingName: null, gymName: null }), "¡Te invitaron a un equipo en DashCore! 🙌");
  });

  test("sin quien invita, nombre ni gimnasio: frases sin huecos", () => {
    const t = text(composeStaffInvitationHtml({ ...BASE, inviterName: null, greetingName: null, gymName: null }));
    assert.match(t, /¡Hola, equipo !/);
    assert.match(t, /Te invitaron a un equipo en DashCore\./);
    assert.match(t, /Te sumaron como Staff en DashCore/);
    assert.doesNotMatch(t, /Te invitó/);
    assert.doesNotMatch(t, /Gimnasio/);
    assert.match(t, /Te escribimos porque te invitaron a un equipo en DashCore\./);
  });

  test("los nombres no inyectan HTML", () => {
    const html = composeStaffInvitationHtml({ ...BASE, inviterName: "<b>x</b>", gymName: "A&B $&", greetingName: "<i>" });
    assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
    assert.match(html, /A&amp;B \$&amp;/);
    assert.doesNotMatch(html, /<i>/);
  });
});
