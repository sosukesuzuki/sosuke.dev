import type { Post } from "../content.ts";
import { escapeHtml } from "../utils.ts";
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "./layout.ts";

const formatDate = (date: Date) => date.toISOString().replace(".000Z", "Z");

/** @param posts newest first */
export function feed(posts: Post[]): string {
  // Entry ids are relative URLs for historical reasons. Changing them would
  // make feed readers show every post as a new one.
  const entries = posts.map(
    (post) => `
  <entry>
    <title>${escapeHtml(post.title)}</title>
    <link href="${SITE_URL}${post.url}"/>
    <updated>${formatDate(post.date)}</updated>
    <id>${post.url}</id>
    <content type="html">${escapeHtml(post.html)}</content>
  </entry>`,
  );
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${SITE_TITLE}</title>
  <subtitle>${escapeHtml(SITE_DESCRIPTION)}</subtitle>
  <link href="${SITE_URL}/feed.xml" rel="self"/>
  <link href="${SITE_URL}/"/>
  <updated>${formatDate(posts[0]?.date ?? new Date(0))}</updated>
  <id>${SITE_URL}/</id>
  <author>
    <name>Sosuke Suzuki</name>
    <email>aosukeke@gmail.com</email>
  </author>${entries.join("")}
</feed>
`;
}
