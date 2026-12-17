import type { BunFile } from "bun";
import { join } from "node:path";
import { loadPosts, ROOT } from "./content.ts";
import { aboutPage } from "./pages/about.ts";
import { adventIndexPage, adventPostPage } from "./pages/advent.ts";
import { feed } from "./pages/feed.ts";
import { postPage } from "./pages/post.ts";
import { topPage } from "./pages/top.ts";

export const CONTENT_DIRS = ["posts", "advent"];
export const STATIC_DIRS = ["img", "styles"];

/** Output file path (e.g. `/about/index.html`) to its content. */
export type Site = Map<string, string | BunFile>;

export async function createSite(): Promise<Site> {
  const [posts, advent2022] = await Promise.all([
    loadPosts("posts"),
    loadPosts("advent/2022"),
  ]);
  const newestFirst = posts.toSorted(
    (a, b) => b.date.getTime() - a.date.getTime(),
  );

  const site: Site = new Map();
  site.set("/index.html", topPage(newestFirst));
  site.set("/about/index.html", aboutPage());
  site.set("/feed.xml", feed(newestFirst));
  for (const post of posts) {
    site.set(`${post.url}index.html`, postPage(post));
  }
  site.set("/advent/2022/index.html", adventIndexPage(advent2022));
  for (const post of advent2022) {
    site.set(`${post.url}index.html`, adventPostPage(post));
  }

  for (const dir of STATIC_DIRS) {
    const cwd = join(ROOT, dir);
    for await (const file of new Bun.Glob("**/*").scan({ cwd })) {
      site.set(`/${dir}/${file}`, Bun.file(join(cwd, file)));
    }
  }
  return site;
}
