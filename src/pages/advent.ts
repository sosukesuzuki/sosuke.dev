import type { Post } from "../content.ts";
import { escapeHtml, formatLongDate } from "../utils.ts";
import { layout } from "./layout.ts";

export function adventPostPage(post: Post): string {
  const day = post.date.getUTCDate();
  const year = post.date.getUTCFullYear();
  return layout({
    url: post.url,
    title: post.title,
    description: post.description,
    styles: ["/styles/post.css"],
    content: `
    <p style="margin-bottom: 24px;">
      <a href="/advent/2022">2022年 sosukesuzuki １人アドベントカレンダー</a>
    </p>
    <p class="date-text">${formatLongDate(post.date)}</p>
    <div class="post">
      <h1>${escapeHtml(post.title)}</h1>
      <p style="margin-bottom: 24px;">
        <b>${year}年の sosukesuzuki 1人アドベントカレンダー ${day} 日目です。</b>
      </p>
      <div>${post.html}</div>
    </div>`,
  });
}

/** @param posts oldest first */
export function adventIndexPage(posts: Post[]): string {
  const title = "2022年 sosukesuzuki 1人アドベントカレンダー";
  return layout({
    url: "/advent/2022/",
    title,
    styles: ["/styles/top.css"],
    content: `<div>
      <div class="profile">
        <img src="/img/logo.jpeg" alt="sosukesuzuki">
        <div>
          <a href="/about">
            <h2>Sosuke Suzuki</h2>
          </a>
          <p>Software Enginner at <a href="https://ubie.life">Ubie,inc</a></p>
        </div>
      </div>
      <h3>${title}</h3>
      <div>
        ${posts
          .map(
            (post) => `<h3 class="blog-post-item">
              ${post.date.getUTCDate()}日目: <a href="${post.url}">${escapeHtml(post.title)}</a>
            </h3>`,
          )
          .join("\n")}
      </div>
    </div>`,
  });
}
