import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { composeStaffInvitationHtml } from "../staffInvitation";
import type { StaffInvitationMail } from "../../domain/mail";

const BASE: StaffInvitationMail = {
  to: "ana@correo.cl",
  subject: "Te invitaron al equipo",
  inviteLink: "https://app.test/auth/invite?token=abc",
  gymName: "Box Pulso",
  inviterName: "Camila Rojas",
  logoUrl: null,
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("invitación al equipo de staff", () => {
  test("dice quién invita, a qué gimnasio y lleva el botón al link", () => {
    const html = composeStaffInvitationHtml(BASE);
    assert.match(text(html), /Camila Rojas te invitó al equipo de Box Pulso\./);
    assert.match(html, /href="https:\/\/app\.test\/auth\/invite\?token=abc"/);
    assert.match(text(html), /Crear mi contraseña/);
    assert.match(text(html), /7 días/);
    assert.doesNotMatch(html, /\{\{/);
  });

  test("sin quien invita ni gimnasio: frases sin huecos", () => {
    assert.match(text(composeStaffInvitationHtml({ ...BASE, inviterName: null })), /Te invitaron al equipo de Box Pulso\./);
    assert.match(text(composeStaffInvitationHtml({ ...BASE, gymName: null })), /Camila Rojas te invitó a su equipo en DashCore\./);
    assert.match(text(composeStaffInvitationHtml({ ...BASE, gymName: null, inviterName: null })), /Te invitaron a un equipo en DashCore\./);
  });

  test("los nombres no inyectan HTML", () => {
    const html = composeStaffInvitationHtml({ ...BASE, inviterName: "<b>x</b>", gymName: "A&B $&" });
    assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
    assert.match(html, /A&amp;B \$&amp;/);
  });
});
