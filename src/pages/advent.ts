import type { Post } from "../content.ts";
import { escapeHtml } from "../utils.ts";
import { layout } from "./layout.ts";
import { postPage } from "./post.ts";

export function adventPostPage(post: Post): string {
  const day = post.date.getUTCDate();
  const year = post.date.getUTCFullYear();
  return postPage(
    post,
    `<a href="/advent/2022/">${year}年 sosukesuzuki 1人アドベントカレンダー</a> ${day}日目`,
  );
}

/** @param posts oldest first */
export function adventIndexPage(posts: Post[]): string {
  const title = "2022年 sosukesuzuki 1人アドベントカレンダー";
  return layout({
    url: "/advent/2022/",
    title,
    styles: ["/styles/post.css"],
    content: `<div class="post">
      <div class="post-date">2022.12</div>
      <h1 class="post-title">${title}</h1>
      <ul class="post-list post-body">
        ${posts
          .map(
            (post) => `<li>
              <a href="${post.url}">${escapeHtml(post.title)}</a>
              <span class="label">${post.date.getUTCDate()}日目</span>
            </li>`,
          )
          .join("\n")}
      </ul>
    </div>`,
  });
}
