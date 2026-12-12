/** Moneda, idioma regional y zona horaria con que se escriben los montos y fechas de un gimnasio. */
export interface GymFormat {
  currency: string;
  locale: string;
  timeZone: string;
}

/** Sin datos del gimnasio (un backend anterior a multi-país), todo queda como en Chile. */
export const DEFAULT_FORMAT: GymFormat = {
  currency: "CLP",
  locale: "es-CL",
  timeZone: "America/Santiago",
};

const accepts = (check: () => unknown): boolean => {
  try {
    check();
    return true;
  } catch {
    return false;
  }
};

const text = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : null;

/**
 * Lee `currency`, `locale` y `gymTimezone` del body (los manda el backend con el
 * contexto del gimnasio). Un valor ausente o que Intl rechaza cae en el de Chile:
 * un dato malo no puede tumbar el correo.
 */
export function gymFormat(body: unknown): GymFormat {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const currency = text(b.currency);
  const locale = text(b.locale);
  const timeZone = text(b.gymTimezone);
  return {
    currency:
      currency && /^[A-Z]{3}$/.test(currency) && accepts(() => new Intl.NumberFormat("es", { style: "currency", currency }))
        ? currency
        : DEFAULT_FORMAT.currency,
    locale: locale && accepts(() => Intl.getCanonicalLocales(locale)) ? locale : DEFAULT_FORMAT.locale,
    timeZone: timeZone && accepts(() => new Intl.DateTimeFormat("es", { timeZone })) ? timeZone : DEFAULT_FORMAT.timeZone,
  };
}

/**
 * En CLP con es-CL devuelve el texto exacto de siempre ("$35.000", "$1.234,5"),
 * que Intl no reproduce. El resto, con el formato de moneda del idioma regional.
 */
export const formatMoney = (amount: number, fmt: GymFormat = DEFAULT_FORMAT): string =>
  fmt.currency === "CLP" && fmt.locale === "es-CL"
    ? `$${amount.toLocaleString("es-CL")}`
    : new Intl.NumberFormat(fmt.locale, { style: "currency", currency: fmt.currency }).format(amount);

/** "12 de diciembre de 2026". */
export const formatLongDate = (date: Date, fmt: GymFormat = DEFAULT_FORMAT): string =>
  date.toLocaleDateString(fmt.locale, {
    timeZone: fmt.timeZone,
    year: "numeric",
    month: "long",
    day: "numeric",
  });

/** "12 de diciembre de 2026 a las 12:30". */
export const formatDateTime = (date: Date, fmt: GymFormat = DEFAULT_FORMAT): string =>
  date.toLocaleString(fmt.locale, {
    timeZone: fmt.timeZone,
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
