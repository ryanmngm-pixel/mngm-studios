/* Runs after the client and server builds: writes every page as finished HTML. */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { NOT_FOUND, PAGES, pageHead, render, sitemap } from "./dist/.server/entry-server.js";

const template = await readFile("dist/index.html", "utf8");
for (const marker of ["<!--head-->", "<!--app-->"]) {
  if (!template.includes(marker)) throw new Error(`index.html is missing ${marker}`);
}

for (const page of [...PAGES, NOT_FOUND]) {
  const html = render(page.path);
  if (!html.includes("<h1")) throw new Error(`No <h1> rendered for ${page.path}`);
  const file = join("dist", page.path === "/" ? "index.html" : page.path.slice(1) + ".html");
  await mkdir(dirname(file), { recursive: true });
  // Function replacers: page copy may contain "$" (prices), which string replacement would interpret
  await writeFile(file, template.replace(/<title>[^<]*<\/title>/, "").replace("<!--head-->", () => pageHead(page)).replace("<!--app-->", () => html));
}
await writeFile("dist/sitemap.xml", sitemap());
await rm("dist/.server", { recursive: true });
console.log(`Prerendered ${PAGES.length + 1} pages`);
