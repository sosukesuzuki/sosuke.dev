import type { Post } from "../content.ts";
import { escapeHtml, formatLongDate } from "../utils.ts";
import { layout } from "./layout.ts";

export function postPage(post: Post): string {
  return layout({
    url: post.url,
    title: post.title,
    description: post.description,
    styles: ["/styles/post.css"],
    content: `<p class="date-text">${formatLongDate(post.date)}</p>
    <div class="post">
      <h1>${escapeHtml(post.title)}</h1>
      <div>${post.html}</div>
    </div>`,
  });
}
