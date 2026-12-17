import { basename, join } from "node:path";
import { renderMarkdown } from "./markdown.ts";

export const ROOT = join(import.meta.dir, "..");

export interface Post {
  url: string;
  title: string;
  description?: string;
  /** Midnight UTC of the publication date. Always read it with UTC getters. */
  date: Date;
  html: string;
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

// Highlighting dominates the build time, so the dev server only re-renders
// the files whose source has changed.
const cache = new Map<string, { source: string; post: Post }>();

function parsePost(path: string, url: string, source: string): Post {
  const match = FRONTMATTER.exec(source);
  if (!match) throw new Error(`${path}: frontmatter is missing`);

  const { title, date, description } = (Bun.YAML.parse(match[1]!) ??
    {}) as Record<string, unknown>;
  if (typeof title !== "string") {
    throw new Error(`${path}: "title" must be a string`);
  }
  const parsedDate = new Date(date as string | Date);
  if (date == null || Number.isNaN(parsedDate.getTime())) {
    throw new Error(`${path}: "date" must be a date like 2025-01-31`);
  }
  if (description !== undefined && typeof description !== "string") {
    throw new Error(`${path}: "description" must be a string`);
  }

  return {
    url,
    title,
    description,
    date: parsedDate,
    html: renderMarkdown(source.slice(match[0].length)),
  };
}

/** Loads `<dir>/*.md`, oldest first. `posts/foo.md` is served at `/posts/foo/`. */
export async function loadPosts(dir: string): Promise<Post[]> {
  const files = await Array.fromAsync(
    new Bun.Glob("*.md").scan({ cwd: join(ROOT, dir) }),
  );
  const posts = await Promise.all(
    files.sort().map(async (file) => {
      const path = `${dir}/${file}`;
      const source = await Bun.file(join(ROOT, path)).text();
      const cached = cache.get(path);
      if (cached?.source === source) return cached.post;

      const post = parsePost(path, `/${dir}/${basename(file, ".md")}/`, source);
      cache.set(path, { source, post });
      return post;
    }),
  );
  return posts.sort((a, b) => a.date.getTime() - b.date.getTime());
}
