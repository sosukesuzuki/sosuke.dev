# sosuke.dev

My personal website, [sosukesuzuki.dev](https://sosukesuzuki.dev). A small static site generator written in TypeScript and run by [Bun](https://bun.com).

```shell
bun install
bun run dev       # dev server with live reload at http://localhost:8080 (change it with PORT)
bun run build     # write the site to _site/
bun run typecheck
bun run format
```

## Adding a post

Create `posts/<slug>.md`. It is served at `/posts/<slug>/` and listed on the top page and in the feed.

```markdown
---
date: 2025-01-31
title: "Title"
description: "Optional"
---
```

## Structure

- `posts/`, `advent/`: articles in Markdown
- `img/`, `styles/`: files copied as they are
- `src/site.ts`: the list of every page and file in the site
- `src/pages/`: page templates
- `src/build.ts`, `src/dev.ts`: entry points
