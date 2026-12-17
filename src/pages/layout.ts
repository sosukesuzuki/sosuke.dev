import { escapeHtml } from "../utils.ts";

export const SITE_URL = "https://sosukesuzuki.dev";
export const SITE_TITLE = "sosukesuzuki.dev";
export const SITE_DESCRIPTION = "sosukesuzuki's personal website";

interface LayoutProps {
  url: string;
  title: string;
  description?: string;
  lang?: string;
  styles?: string[];
  content: string;
}

export function layout(props: LayoutProps): string {
  const title = escapeHtml(props.title);
  const description = escapeHtml(props.description ?? SITE_DESCRIPTION);
  const absoluteUrl = `${SITE_URL}${props.url}`;
  return /* HTML */ `<!doctype html>
    <html lang="${props.lang ?? "ja"}">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />

        <link rel="shortcut icon" href="/img/favicon.ico" />
        <title>${title}</title>

        ${["/styles/styles.css", ...(props.styles ?? [])]
          .map((href) => `<link rel="stylesheet" href="${href}" />`)
          .join("\n")}

        <meta name="author" content="Sosuke Suzuki" />

        <meta name="description" content="${description}" />

        <meta name="twitter:card" content="summary" />
        <meta name="twitter:site" content="@__sosukesuzuki" />
        <meta name="twitter:url" content="${absoluteUrl}" />
        <meta name="twitter:description" content="${description}" />
        <meta name="twitter:image" content="${SITE_URL}/img/large-logo.jpeg" />

        <meta property="og:type" content="article" />
        <meta property="og:url" content="${absoluteUrl}" />
        <meta property="og:title" content="${title}" />
        <meta property="og:site_name" content="${SITE_TITLE}" />
        <meta property="og:description" content="${description}" />
        <meta property="og:image" content="${SITE_URL}/img/large-logo.jpeg" />
        <link
          rel="alternate"
          type="application/atom+xml"
          title="Atom Feed"
          href="${SITE_URL}/feed.xml"
        />
      </head>
      <body>
        <header class="site-header">
          <a class="site-title" href="/">${SITE_TITLE}</a>
          <nav class="site-nav">
            <a href="/about/">About</a>
            <a href="https://github.com/sosukesuzuki">GitHub</a>
            <a href="https://twitter.com/__sosukesuzuki">Twitter</a>
          </nav>
        </header>
        <main>${props.content}</main>
        <footer class="site-footer">
          <small>© ${new Date().getFullYear()} Sosuke Suzuki</small>
          <a href="/feed.xml">RSS</a>
        </footer>
      </body>
    </html>`;
}
