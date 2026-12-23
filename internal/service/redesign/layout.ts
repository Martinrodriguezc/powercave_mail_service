import { DASHCORE_LOGOS } from "../../domain/logo";
import { redesignLayoutTemplate } from "../../domain/templates";
import { escapeHtml } from "../../../utils/html";

/**
 * Marco común de los correos del demo del rediseño (`Dashcore-Redesign/correos/`,
 * variante Red Hat): fondo, isotipo, saludo, tarjeta con título, firma y pie.
 * Cada correo aporta su contenido.
 */

// Colores del tema claro del rediseño (tokens.css). El correo no lee CSS
// variables: van fijos aquí, con el mismo nombre que en el front.
export const DS = {
  text: "#0e1015",
  text2: "#464c5a",
  text3: "#767d8d",
  line: "#eceef2",
  surface: "#f6f7f9",
  accent: "#dd920d",
  accentText: "#a86a00",
  onAccent: "#0e1015",
  warn: "#b87607",
  bad: "#d33a47",
  info: "#3f6fc8",
} as const;

const FALLBACK = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Helvetica,Arial,sans-serif";
export const FONT_TITLE = `'Red Hat Display',${FALLBACK}`;
export const FONT_TEXT = `'Red Hat Text',${FALLBACK}`;
export const FONT_SERIF = "'Newsreader',ui-serif,'New York',Georgia,'Times New Roman',serif";

const FOOTER_LINKS = [
  { label: "Ayuda", href: "https://dashcore.cl" },
  { label: "Términos", href: "https://dashcore.cl" },
  { label: "Privacidad", href: "https://www.dashcore.cl/pol%C3%ADtica-de-privacidad" },
];

/** Dónde apuntan las imágenes: CID adjunto al enviar, data URI en la vista previa. */
export interface RedesignAssets {
  isotipoSrc: string;
  backgroundSrc: string;
}

export const MAIL_ASSETS: RedesignAssets = {
  isotipoSrc: "cid:dashcore_isotipo",
  backgroundSrc: "cid:mail_background",
};

const dataUri = (cid: string) => {
  const image = DASHCORE_LOGOS.find((l) => l.cid === cid)!;
  return `data:${image.contentType};base64,${image.base64}`;
};

export const previewAssets = (): RedesignAssets => ({
  isotipoSrc: dataUri("dashcore_isotipo"),
  backgroundSrc: dataUri("mail_background"),
});

/**
 * La primera aparición de `highlight` en el título, como palabra entera y sin
 * importar mayúsculas ("3 días" no se marca dentro de "13 días"), va en la
 * serif itálica del rediseño. Se busca en el texto sin escapar, para no partir
 * una entidad.
 */
export const titleHtml = (title: string, highlight: string): string => {
  const part = highlight.trim();
  if (!part) return escapeHtml(title);
  const escaped = part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(?<![\\p{L}\\d])${escaped}(?![\\p{L}\\d])`, "iu").exec(title);
  if (!match) return escapeHtml(title);
  const at = match.index;
  const em = `<em style="font-family:${FONT_SERIF};font-style:italic;font-weight:500;font-size:1.1em;letter-spacing:-.005em;color:${DS.accentText};white-space:nowrap">${escapeHtml(match[0])}</em>`;
  return escapeHtml(title.slice(0, at)) + em + escapeHtml(title.slice(at + match[0].length));
};

/** Párrafos del texto editable: el primero destacado (`lead`) o todos, según el correo. */
export const paragraphs = (text: string, allLead: boolean): string =>
  String(text)
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .map((line, i) =>
      allLead || i === 0
        ? `<p class="lead" style="margin:0 0 18px;font-family:${FONT_TEXT};font-size:17px;line-height:27px;color:${DS.text}">${escapeHtml(line)}</p>`
        : `<p class="p" style="margin:0 0 16px;font-family:${FONT_TEXT};font-size:15.5px;line-height:25px;color:#424856">${escapeHtml(line)}</p>`,
    )
    .join("");

const LINE = "border-bottom:1px dotted rgba(14,16,21,.22)";

export const heading = (text: string, first: boolean) =>
  `<div style="padding-top:${first ? 0 : 22}px;font-family:${FONT_TEXT};font-size:12px;line-height:16px;font-weight:700;color:${DS.accentText};padding-bottom:4px">${escapeHtml(text)}</div>`;

export interface Row {
  label: string;
  value: string;
  valueColor?: string;
  /** El valor puede partirse en varias líneas (un nombre de plan o una dirección larga). */
  wrap?: boolean;
  /** Nombres bajo la fila, a todo el ancho. */
  names?: string;
}

const rowHtml = (row: Row): string => {
  const pad = row.names ? "9px 0 3px" : "9px 0";
  const line = row.names ? "" : `${LINE};`;
  const main = `<tr>
          <td class="tk-l" style="padding:${pad};${line}font-family:${FONT_TEXT};font-size:13px;line-height:18px;color:${DS.text3}">${escapeHtml(row.label)}</td>
          <td class="tk-v" align="right" style="padding:${pad};${line}padding-left:14px;font-family:${FONT_TEXT};font-size:13.5px;line-height:18px;font-weight:700;color:${row.valueColor ?? DS.text};text-align:right;${row.wrap ? "word-break:break-word" : "white-space:nowrap"}">${escapeHtml(row.value)}</td></tr>`;
  if (!row.names) return main;
  return `${main}<tr>
          <td colspan="2" class="tk-n" style="padding:0 0 9px;${LINE};font-family:${FONT_TEXT};font-size:13px;line-height:19px;color:${DS.text2}">${escapeHtml(row.names)}</td></tr>`;
};

export const rowsTable = (rows: Row[]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.map(rowHtml).join("")}</table>`;

/** "En 24 horas", "En 1 hora" o "En 30 minutos". */
export function expiresIn(minutes: unknown): string | null {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) return null;
  if (minutes % 60 === 0) return `En ${minutes / 60} ${minutes === 60 ? "hora" : "horas"}`;
  return `En ${Math.round(minutes)} minutos`;
}

/** El link de acción subrayado en ámbar, con la flecha ↗ (demo `.acts`). */
export const ctaLink = (href: string, label: string) =>
  `<p class="acts" style="margin:8px 0 24px;font-family:${FONT_TEXT};font-size:15px;line-height:22px"><a class="lnk" href="${escapeHtml(href)}" target="_blank" style="font-weight:700;color:${DS.text};text-decoration:underline;text-decoration-color:${DS.accent};text-decoration-thickness:2px;text-underline-offset:6px">${escapeHtml(label)}</a><span style="color:${DS.accent};font-weight:700">&nbsp;&nbsp;↗</span></p>`;

/** El recuadro gris de datos (Ventas, Tu plan...). */
export const dataBox = (inner: string, padding = "18px 20px 12px") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F5F7" style="background:#F4F5F7;border-radius:16px">
      <tr><td class="tk" style="padding:${padding}">${inner}</td></tr></table>`;

export interface RedesignMail {
  subject: string;
  preheader: string;
  greetingName: string;
  /** Ya en HTML (con `titleHtml`). */
  titleHtml: string;
  /** Ya en HTML: cuerpo, datos y link. */
  content: string;
  signatureSub: string;
  footerNote: string;
  /** Junto al logo de arriba, en gris: "Trainer" en los correos del entrenador. */
  brandSuffix?: string;
}

export function renderRedesignMail(mail: RedesignMail, assets: RedesignAssets = MAIL_ASSETS): string {
  const replacements: Record<string, string> = {
    SUBJECT: escapeHtml(mail.subject),
    PREHEADER: escapeHtml(mail.preheader),
    BACKGROUND: escapeHtml(assets.backgroundSrc),
    ISOTIPO: escapeHtml(assets.isotipoSrc),
    FONT_TITLE,
    FONT_TEXT,
    FONT_SERIF,
    GREETING_NAME: escapeHtml(mail.greetingName),
    TITLE: mail.titleHtml,
    CONTENT: mail.content,
    SIGNATURE_SUB: escapeHtml(mail.signatureSub),
    BRAND_SUFFIX: mail.brandSuffix ? `<span style="color:#767D8D"> ${escapeHtml(mail.brandSuffix)}</span>` : "",
    FOOTER_LINKS: FOOTER_LINKS.map(
      (l) =>
        `<a class="fl" href="${l.href}" target="_blank" style="margin:0 11px;font-family:${FONT_TEXT};font-size:13px;line-height:20px;font-weight:500;color:#424856;text-decoration:underline;text-decoration-color:#B4BAC5;text-decoration-thickness:1px;text-underline-offset:5px">${l.label}</a>`,
    ).join(""),
    FOOTER_NOTE: escapeHtml(mail.footerNote),
  };
  // Una sola pasada: un valor que contenga {{X}} no se vuelve a expandir.
  const html = redesignLayoutTemplate.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
    key in replacements ? replacements[key]! : match,
  );
  return pinColorsForOutlook(html);
}

const HEX = /^#([0-9a-f]{6})$/i;

/**
 * Outlook (iOS, Android y web) en modo oscuro invierte los colores por su cuenta
 * e ignora `color-scheme`: el saludo y el logo quedaban blancos sobre el fondo
 * claro. Cada etiqueta con color de texto o de fondo recibe una clase por ese
 * color, y el <style> suma las reglas `[data-ogsc]` / `[data-ogsb]` con las que
 * Outlook respeta el color original. Así el correo se ve claro en todos lados.
 */
function pinColorsForOutlook(html: string): string {
  const text = new Set<string>();
  const bg = new Set<string>();
  const tagged = html.replace(/<([a-zA-Z][a-zA-Z0-9]*)((?:\s[^>]*)?)>/g, (tag, name: string, attrs: string) => {
    const classes: string[] = [];
    const style = /\sstyle="([^"]*)"/.exec(attrs)?.[1] ?? "";
    for (const decl of style.split(";")) {
      const [prop = "", value = ""] = decl.split(":").map((part) => part.trim().toLowerCase());
      const hex = HEX.exec(value)?.[1];
      if (!hex) continue;
      if (prop === "color") (text.add(hex), classes.push(`ol-c-${hex}`));
      else if (prop === "background" || prop === "background-color") (bg.add(hex), classes.push(`ol-bg-${hex}`));
    }
    const bgcolor = HEX.exec(/\sbgcolor="([^"]*)"/.exec(attrs)?.[1] ?? "")?.[1]?.toLowerCase();
    if (bgcolor && !classes.includes(`ol-bg-${bgcolor}`)) (bg.add(bgcolor), classes.push(`ol-bg-${bgcolor}`));
    if (classes.length === 0) return tag;
    const unique = [...new Set(classes)].join(" ");
    if (/\sclass="/.test(attrs)) return `<${name}${attrs.replace(/\sclass="([^"]*)"/, (_m, c: string) => ` class="${c} ${unique}"`)}>`;
    return `<${name} class="${unique}"${attrs}>`;
  });
  const rules = [
    ...[...text].map((h) => `[data-ogsc] .ol-c-${h}, .ol-c-${h}[data-ogsc] { color:#${h} !important; }`),
    ...[...bg].map((h) => `[data-ogsb] .ol-bg-${h}, .ol-bg-${h}[data-ogsb] { background-color:#${h} !important; }`),
  ].join("\n  ");
  // El marcador está en el <head>, antes que cualquier texto del correo.
  return tagged.replace("/*OUTLOOK_LIGHT*/", rules);
}
