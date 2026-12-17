import type { Post } from "../content.ts";
import { escapeHtml, formatMonthDay } from "../utils.ts";
import { layout, SITE_TITLE } from "./layout.ts";

function renderPost(post: Post): string {
  return `<h3 class="blog-post-item">
    <a href="${post.url}"><span class="date">${formatMonthDay(post.date)}</span>${escapeHtml(post.title)}</a>
  </h3>`;
}

/** @param posts newest first */
export function topPage(posts: Post[]): string {
  const postsByYear = Map.groupBy(posts, (post) => post.date.getUTCFullYear());
  return layout({
    url: "/",
    title: SITE_TITLE,
    styles: ["/styles/top.css"],
    content: `<div>
      <div class="profile">
        <img src="/img/logo.jpeg" alt="sosukesuzuki">
        <div>
          <a href="/about">
            <h2>Sosuke Suzuki</h2>
          </a>
          <p>輝く明日へ　タコパワー</p>
        </div>
      </div>
      <div>
        ${Array.from(
          postsByYear,
          ([year, posts]) => `<h2>${year}</h2>
          ${posts.map(renderPost).join("\n")}`,
        ).join("\n")}
      </div>
    </div>`,
  });
}
