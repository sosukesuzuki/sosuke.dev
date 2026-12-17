import { expect, test } from "bun:test";
import { renderMarkdown } from "./markdown.ts";

test("links URLs next to Japanese text", () => {
  expect(renderMarkdown("詳細は、https://example.com/a?b=1&c=2、を参照")).toBe(
    '<p>詳細は、<a href="https://example.com/a?b=1&amp;c=2">https://example.com/a?b=1&amp;c=2</a>、を参照</p>\n',
  );
  expect(renderMarkdown("(https://example.com/a_(b)).")).toBe(
    '<p>(<a href="https://example.com/a_(b)">https://example.com/a_(b)</a>).</p>\n',
  );
  expect(renderMarkdown("今の example.com です")).toBe(
    '<p>今の <a href="http://example.com">example.com</a> です</p>\n',
  );
});

test("does not link inside links and code", () => {
  expect(renderMarkdown("[example.com](/a) `https://example.com`")).toBe(
    '<p><a href="/a">example.com</a> <code>https://example.com</code></p>\n',
  );
});

test("does not strike through ranges", () => {
  expect(renderMarkdown("2~3倍、4~5倍")).toBe("<p>2~3倍、4~5倍</p>\n");
});

test("numbers footnotes in the order of reference", () => {
  const html = renderMarkdown(
    "a[^x] b[^y] c[^x] d[^none] `[^x]`\n\n[^y]: Y\n[^x]: https://example.com\n[^unused]: Z\n",
  );
  expect(html).toContain(
    'a<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>',
  );
  expect(html).toContain(
    'b<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup>',
  );
  expect(html).toContain(
    'c<sup class="footnote-ref"><a href="#fn1" id="fnref1:1">[1:1]</a></sup>',
  );
  expect(html).toContain("d[^none] <code>[^x]</code>");
  expect(html).toContain(
    '<li id="fn1" class="footnote-item"><p><a href="https://example.com">https://example.com</a> <a href="#fnref1" class="footnote-backref">↩︎</a> <a href="#fnref1:1" class="footnote-backref">↩︎</a></p>\n</li>',
  );
  expect(html).not.toContain("Z");
});

test("leaves footnote definitions in code blocks", () => {
  expect(renderMarkdown("```\n[^1]: a\n```\n")).toContain("[^1]: a");
});

test("colors code without changing it", () => {
  const code = 'const f = (a: string) => `<${a}>` && /["\'`]/g; // "&amp;"';
  const html = renderMarkdown(`\`\`\`ts\n${code}\n\`\`\`\n`);
  expect(html).toContain('<span style="color:#D73A49">const</span>');
  expect(html).toContain('<span style="color:#6F42C1">f</span>');

  const text = new HTMLRewriter();
  let source = "";
  text.on("code", { text: (chunk) => void (source += chunk.text) });
  text.transform(html);
  expect(source).toBe(Bun.escapeHTML(code));
});

test.each([
  "const a = `${",
  "<div>{",
  "'",
  "a ? b",
  "({[",
  "}])",
  "/",
  "type A = {",
  "`\\",
])("copes with incomplete code: %s", (code) => {
  for (const language of ["tsx", "shell", "html", "cpp"]) {
    renderMarkdown(`\`\`\`${language}\n${code}\n\`\`\`\n`);
  }
});
