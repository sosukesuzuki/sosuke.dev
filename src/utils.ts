const pad = (n: number) => String(n).padStart(2, "0");

/** `August, 21 2025` */
export function formatLongDate(date: Date): string {
  const month = date.toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
  return `${month}, ${pad(date.getUTCDate())} ${date.getUTCFullYear()}`;
}

/** `08-21` */
export function formatMonthDay(date: Date): string {
  return `${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export const escapeHtml = Bun.escapeHTML;
