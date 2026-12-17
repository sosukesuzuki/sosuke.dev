import shiki from "@shikijs/markdown-it";
import MarkdownIt from "markdown-it";
import footnote from "markdown-it-footnote";
import type { ThemeRegistration } from "shiki";
import githubLight from "shiki/themes/github-light.mjs";

const theme: ThemeRegistration = {
  ...githubLight,
  colors: {
    ...githubLight.colors,
    "editor.background": "#f5f5f5", // --surface-color in styles.css
  },
};

const md = new MarkdownIt({ html: true, linkify: true })
  .use(footnote)
  .use(await shiki({ theme }));

// Link scheme-less domains such as `example.com` too. Off by default since
// markdown-it 15, and existing posts rely on it.
md.linkify.set({ fuzzyLink: true });

export function renderMarkdown(source: string): string {
  return md.render(source);
}
