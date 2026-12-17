import { rm } from "node:fs/promises";
import { join } from "node:path";
import { ROOT } from "./content.ts";
import { createSite } from "./site.ts";

const OUT_DIR = join(ROOT, "_site");

const start = performance.now();
const site = await createSite();

await rm(OUT_DIR, { recursive: true, force: true });
await Promise.all(
  Array.from(site, ([path, content]) =>
    Bun.write(join(OUT_DIR, path), content as string | Blob),
  ),
);

const elapsed = Math.round(performance.now() - start);
console.log(`Wrote ${site.size} files to _site in ${elapsed}ms`);
