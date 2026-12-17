import type { Post } from "../content.ts";
import { escapeHtml, formatDate, formatIsoDate } from "../utils.ts";
import { layout } from "./layout.ts";

/** @param series HTML shown below the title */
export function postPage(post: Post, series?: string): string {
  return layout({
    url: post.url,
    title: post.title,
    description: post.description,
    styles: ["/styles/post.css"],
    content: `<article class="post">
      <time class="post-date" datetime="${formatIsoDate(post.date)}">${formatDate(post.date)}</time>
      <div>
        <h1 class="post-title">${escapeHtml(post.title)}</h1>
        ${series ? `<p class="post-series">${series}</p>` : ""}
      </div>
      <div class="post-body">${post.html}</div>
    </article>`,
  });
}
