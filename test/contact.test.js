import assert from "node:assert/strict";
import process from "node:process";
import { afterEach, beforeEach, test } from "node:test";
import handler from "../api/contact.js";

let sent;
const realFetch = globalThis.fetch;

beforeEach(() => {
  process.env.RESEND_API_KEY = "test";
  sent = null;
  globalThis.fetch = async (url, options) => {
    sent = JSON.parse(options.body);
    return { ok: true, status: 200, json: async () => ({ id: "x" }) };
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function post(body) {
  const res = { headers: {}, setHeader() {}, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await handler({ method: "POST", body }, res);
  return res;
}

const basic = { name: "Ana", email: "ana@example.com", message: "Hello" };

test("the original three-field submission still works", async () => {
  const res = await post(basic);
  assert.equal(res.code, 200);
  assert.ok(!sent.text.includes("Project Details"));
});

test("new fields reach the email, escaped", async () => {
  await post({ ...basic, business: "<b>Co</b>", plan: "MNGM Continuous ($149 per month)", objectives: "Sell online" });
  assert.match(sent.text, /Plan: MNGM Continuous \(\$149 per month\)/);
  assert.match(sent.html, /&lt;b&gt;Co&lt;\/b&gt;/);
  assert.ok(!sent.html.includes("<b>Co</b>"));
});

test("invalid email is rejected and the honeypot sends nothing", async () => {
  assert.equal((await post({ ...basic, email: "nope" })).code, 400);
  assert.equal((await post({ ...basic, website_url: "spam" })).code, 200);
  assert.equal(sent, null);
});

test("a delivery failure is reported, not swallowed", async () => {
  globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
  assert.equal((await post(basic)).code, 502);
});
