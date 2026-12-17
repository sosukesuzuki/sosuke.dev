const pad = (n: number) => String(n).padStart(2, "0");

/** `08.21` */
export function formatMonthDay(date: Date): string {
  return `${pad(date.getUTCMonth() + 1)}.${pad(date.getUTCDate())}`;
}

/** `2025.08.21` */
export function formatDate(date: Date): string {
  return `${date.getUTCFullYear()}.${formatMonthDay(date)}`;
}

/** `2025-08-21`, for `<time datetime>` */
export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export const escapeHtml = Bun.escapeHTML;

/** Decodes the characters that `escapeHtml` and `Bun.markdown` escape. */
export function unescapeHtml(html: string): string {
  return html
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");
}
