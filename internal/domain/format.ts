const CHILE = { locale: "es-CL", timeZone: "America/Santiago" };

/** "12 de diciembre de 2026". */
export const formatLongDate = (date: Date): string =>
  date.toLocaleDateString(CHILE.locale, {
    timeZone: CHILE.timeZone,
    year: "numeric",
    month: "long",
    day: "numeric",
  });

/** "12 de diciembre de 2026 a las 12:30". */
export const formatDateTime = (date: Date): string =>
  date.toLocaleString(CHILE.locale, {
    timeZone: CHILE.timeZone,
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
