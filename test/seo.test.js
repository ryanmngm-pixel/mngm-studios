import assert from "node:assert/strict";
import { test } from "node:test";
import { PAGES, pageHead } from "../src/seo.js";
import { FAQ } from "../src/copy.js";
import { CONTINUOUS, PACKAGES, usd } from "../src/plans.js";

test("every page has its own title and description, short enough to show in full in search results", () => {
  for (const { path, title, description } of PAGES) {
    assert.ok(title.length <= 60, `${path}: title is ${title.length} characters`);
    assert.ok(description.length >= 70 && description.length <= 160, `${path}: description is ${description.length} characters`);
  }
  assert.equal(new Set(PAGES.map((p) => p.title)).size, PAGES.length, "titles repeat");
  assert.equal(new Set(PAGES.map((p) => p.description)).size, PAGES.length, "descriptions repeat");
});

test("structured data is valid JSON, and the homepage's questions match the ones on the page", () => {
  for (const page of PAGES) {
    const json = pageHead(page).match(/<script type="application\/ld\+json">(.*)<\/script>/)?.[1];
    assert.ok(json, `${page.path}: no structured data`);
    const graph = JSON.parse(json)["@graph"];
    if (page.path !== "/") continue;
    const faq = graph.find((n) => n["@type"] === "FAQPage");
    assert.deepEqual(faq.mainEntity.map((q) => q.name), FAQ.map(([q]) => q));
    assert.ok(graph.some((n) => n["@type"] === "LocalBusiness" && n.hasOfferCatalog.itemListElement.length === 6));
  }
});

test("the answer about cost quotes the current prices", () => {
  const cost = FAQ[0][1];
  for (const price of [PACKAGES[0].price, PACKAGES[1].price, CONTINUOUS.monthly, CONTINUOUS.onboarding]) assert.ok(cost.includes(usd(price)), usd(price));
});
