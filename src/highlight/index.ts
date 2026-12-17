import { escapeHtml } from "../utils.ts";
import { languages, tokenize } from "./languages.ts";
import { tokenizeScript } from "./script.ts";
import { COLORS, type Token } from "./theme.ts";

const SCRIPT = new Set([
  "js",
  "jsx",
  "javascript",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "typescript",
  "mts",
  "cts",
]);

function parse(code: string, language: string): Token[] {
  if (SCRIPT.has(language)) return tokenizeScript(code);
  const rules = languages[language];
  return rules ? tokenize(code, rules) : [{ text: code }];
}

/** Returns the HTML inside `<code>`. Unknown languages are left uncolored. */
export function highlight(code: string, language: string): string {
  return parse(code, language)
    .map(({ text, kind }) => {
      const html = escapeHtml(text);
      // Inline styles, because the feed has no stylesheet
      return kind ? `<span style="color:${COLORS[kind]}">${html}</span>` : html;
    })
    .join("");
}
