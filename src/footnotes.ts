const DEFINITION = /^\[\^([^\]\s]+)\]:[ \t]*(.*)$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * Takes the footnote definitions (`[^1]: text`) out of a Markdown source.
 * A definition continues over the following lines until a blank line, and over
 * paragraphs indented by four spaces.
 */
export function extractDefinitions(source: string): {
  body: string;
  definitions: Map<string, string>;
} {
  const body: string[] = [];
  const definitions = new Map<string, string>();
  const lines = source.split(/\r?\n/);
  let fence: string | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const marker = FENCE.exec(line)?.[1];
    if (fence) {
      // A closing fence is at least as long as the opening one
      if (marker?.startsWith(fence) && line.trim() === marker) {
        fence = undefined;
      }
    } else {
      fence = marker;
    }

    const match = fence ? null : DEFINITION.exec(line);
    if (!match) {
      body.push(line);
      continue;
    }

    const content = [match[2]!];
    while (i + 1 < lines.length) {
      const next = lines[i + 1]!;
      if (DEFINITION.test(next)) break;
      if (next.trim() === "") {
        if (!/^(?: {4}|\t)/.test(lines[i + 2] ?? "")) break;
      } else if (content.at(-1) === "" && !/^(?: {4}|\t)/.test(next)) {
        break;
      }
      content.push(next.replace(/^(?: {4}|\t)/, ""));
      i++;
    }
    definitions.set(match[1]!, content.join("\n"));
  }
  return { body: body.join("\n"), definitions };
}

/** Numbers the footnotes of one article in the order they are referenced. */
export class Footnotes {
  #definitions: Map<string, string>;
  /** Label to the number of references to it. Its order is the numbering. */
  #references = new Map<string, number>();

  constructor(definitions: Map<string, string>) {
    this.#definitions = definitions;
  }

  /** HTML for `[^label]`, or undefined when there is no such footnote. */
  reference(label: string): string | undefined {
    if (!this.#definitions.has(label)) return undefined;
    const count = this.#references.get(label) ?? 0;
    this.#references.set(label, count + 1);

    const number = [...this.#references.keys()].indexOf(label) + 1;
    const id = referenceId(number, count);
    return `<sup class="footnote-ref"><a href="#fn${number}" id="fnref${id}">[${id}]</a></sup>`;
  }

  /** The list of footnotes shown at the end of the article. */
  render(renderMarkdown: (source: string) => string): string {
    // Footnotes can refer to other footnotes, which adds entries on the way
    const contents: string[] = [];
    for (const label of this.#references.keys()) {
      contents.push(renderMarkdown(this.#definitions.get(label)!).trimEnd());
    }
    if (contents.length === 0) return "";

    const counts = [...this.#references.values()];
    const items = contents.map((content, i) => {
      const backrefs = Array.from(
        { length: counts[i]! },
        (_, n) =>
          ` <a href="#fnref${referenceId(i + 1, n)}" class="footnote-backref">↩︎</a>`,
      ).join("");
      const html = content.endsWith("</p>")
        ? `${content.slice(0, -"</p>".length)}${backrefs}</p>`
        : content + backrefs;
      return `<li id="fn${i + 1}" class="footnote-item">${html}\n</li>\n`;
    });
    return `<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
${items.join("")}</ol>
</section>
`;
  }
}

/** `1` for the first reference to a footnote, then `1:1`, `1:2`, ... */
function referenceId(number: number, count: number): string {
  return count === 0 ? `${number}` : `${number}:${count}`;
}
