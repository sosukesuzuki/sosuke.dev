import { watch } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./content.ts";
import { CONTENT_DIRS, createSite, STATIC_DIRS } from "./site.ts";
import { escapeHtml } from "./utils.ts";

const RELOAD_PATH = "/__reload";

// Editing anything under src/ makes `bun --watch` restart this process. The
// browser then reconnects, sees a different id and reloads itself.
const bootId = crypto.randomUUID();

const RELOAD_SCRIPT = `<script>
{
  let id;
  const source = new EventSource("${RELOAD_PATH}");
  source.addEventListener("boot", (event) => {
    if (id && id !== event.data) location.reload();
    id = event.data;
  });
  source.addEventListener("reload", () => location.reload());
}
</script>`;

type Client = ReadableStreamDefaultController<string>;
const clients = new Set<Client>();

function connect(): Response {
  let client: Client;
  const stream = new ReadableStream<string>({
    start(controller) {
      client = controller;
      clients.add(client);
      client.enqueue(`retry: 200\nevent: boot\ndata: ${bootId}\n\n`);
    },
    cancel() {
      clients.delete(client);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
    },
  });
}

function html(body: string, status = 200): Response {
  return new Response(body + RELOAD_SCRIPT, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function build() {
  const site = createSite();
  // Requests await `site` and show the error in the browser as well.
  site.catch((error) => console.error(error));
  return site;
}

let site = build();

let timer: Timer | undefined;
for (const dir of [...CONTENT_DIRS, ...STATIC_DIRS]) {
  watch(join(ROOT, dir), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      site = build();
      await site.catch(() => {});
      for (const client of clients) client.enqueue("event: reload\ndata:\n\n");
    }, 50);
  });
}

const server = Bun.serve({
  hostname: "localhost",
  port: Number(process.env.PORT ?? 8080),
  async fetch(request, server) {
    const url = new URL(request.url);
    if (url.pathname === RELOAD_PATH) {
      server.timeout(request, 0);
      return connect();
    }

    const path = decodeURIComponent(url.pathname);
    const files = await site;
    const content = files.get(path.endsWith("/") ? `${path}index.html` : path);
    if (content === undefined) {
      // Same as Netlify: /about -> /about/
      if (files.has(`${path}/index.html`)) {
        return Response.redirect(`${url.pathname}/${url.search}`, 301);
      }
      return html("<!doctype html><h1>404 Not Found</h1>", 404);
    }
    if (typeof content !== "string") {
      return new Response(content, {
        headers: { "Cache-Control": "no-store" },
      });
    }
    if (path.endsWith(".xml")) {
      return new Response(content, {
        headers: { "Content-Type": "application/xml; charset=utf-8" },
      });
    }
    return html(content);
  },
  error(error) {
    const message = escapeHtml(error.stack ?? String(error));
    return html(`<!doctype html><pre>${message}</pre>`, 500);
  },
});

console.log(`Dev server: ${server.url}`);
