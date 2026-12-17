import type { Post } from "../content.ts";
import { escapeHtml, formatIsoDate, formatMonthDay } from "../utils.ts";
import { layout, SITE_TITLE } from "./layout.ts";

function renderPost(post: Post): string {
  return `<li>
    <a href="${post.url}">${escapeHtml(post.title)}</a>
    <time class="label" datetime="${formatIsoDate(post.date)}">${formatMonthDay(post.date)}</time>
  </li>`;
}

/** @param posts newest first */
export function topPage(posts: Post[]): string {
  const postsByYear = Map.groupBy(posts, (post) => post.date.getUTCFullYear());
  return layout({
    url: "/",
    title: SITE_TITLE,
    content: `<div class="profile">
      <img src="/img/large-logo.jpeg" width="80" height="80" alt="">
      <div>
        <h1>Sosuke Suzuki</h1>
        <p>輝く明日へ　タコパワー</p>
      </div>
    </div>
    ${Array.from(
      postsByYear,
      ([year, posts]) => `<section class="section">
        <h2>${year}</h2>
        <ul class="post-list">${posts.map(renderPost).join("\n")}</ul>
      </section>`,
    ).join("\n")}`,
  });
}
