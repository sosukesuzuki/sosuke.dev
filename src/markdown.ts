import { extractDefinitions, Footnotes } from "./footnotes.ts";
import { highlight } from "./highlight/index.ts";
import { unescapeHtml } from "./utils.ts";

const OPTIONS: Bun.markdown.Options = {
  // `2~3倍、4~5倍` would be struck through
  strikethrough: false,
  tasklists: false,
};

// Bun's own autolinks need a space before the URL, which Japanese text does
// not have. Text is already escaped here, so `&quot;` and others end a URL.
const URL_CHAR = String.raw`(?!&(?:quot|lt|gt);)[^\s<>、。，．「」（）]`;
const INLINE = new RegExp(
  [
    String.raw`\[\^(?<footnote>[^\]\s]+)\]`,
    String.raw`(?<url>https?://(?:${URL_CHAR})+)`,
    // Scheme-less domains such as `example.com`
    String.raw`(?<![\w@./-])(?<domain>(?:[a-z\d][a-z\d-]*\.)+(?:com|org|net|io|jp|fm)(?![\w.-])(?:/(?:${URL_CHAR})*)?)`,
  ].join("|"),
  "gi",
);

/** Splits off the punctuation that ends the sentence rather than the URL. */
function splitUrl(text: string): [url: string, rest: string] {
  let url = text;
  for (;;) {
    const trimmed = url.replace(/[.,:;!?'*]+$/, "");
    const isUnbalanced =
      trimmed.endsWith(")") &&
      trimmed.split(")").length > trimmed.split("(").length;
    const next = isUnbalanced ? trimmed.slice(0, -1) : trimmed;
    if (next === url) return [url, text.slice(url.length)];
    url = next;
  }
}

function renderInline(text: string, footnotes: Footnotes): string {
  return text.replace(INLINE, (match, ...args) => {
    const { footnote, url, domain } = args.at(-1) as Record<string, string>;
    if (footnote) return footnotes.reference(footnote) ?? match;

    const [label, rest] = splitUrl((url ?? domain)!);
    const href = encodeURI(url ? label : `http://${label}`);
    // Keep what was already percent-encoded
    return `<a href="${href.replaceAll("%25", "%")}">${label}</a>${rest}`;
  });
}

function render(source: string, footnotes: Footnotes): string {
  /** How many elements whose text must be left alone are open. */
  let verbatim = 0;
  let language = "";
  let code = "";
  let text = "";

  return new HTMLRewriter()
    .on("a, code, pre, script, style", {
      element(element) {
        verbatim++;
        element.onEndTag(() => void verbatim--);
      },
    })
    .on("pre", {
      element(element) {
        // The feed has no stylesheet. The background is --surface-color.
        element.setAttribute("style", "background-color:#f5f5f5;color:#24292e");
        element.setAttribute("tabindex", "0");
      },
    })
    .on("pre > code", {
      element(element) {
        language =
          element.getAttribute("class")?.replace(/^language-/, "") ?? "";
      },
      text(chunk) {
        code += chunk.text;
        if (!chunk.lastInTextNode) return void chunk.remove();
        const source = unescapeHtml(code).replace(/\n$/, "");
        chunk.replace(highlight(source, language), { html: true });
        code = "";
      },
    })
    .onDocument({
      text(chunk) {
        if (verbatim > 0) return;
        // A text can come in several chunks
        text += chunk.text;
        if (!chunk.lastInTextNode) return void chunk.remove();
        chunk.replace(renderInline(text, footnotes), { html: true });
        text = "";
      },
    })
    .transform(Bun.markdown.html(source, OPTIONS));
}

export function renderMarkdown(source: string): string {
  const { body, definitions } = extractDefinitions(source);
  const footnotes = new Footnotes(definitions);
  const html = render(body, footnotes);
  return html + footnotes.render((note) => render(note, footnotes));
}
