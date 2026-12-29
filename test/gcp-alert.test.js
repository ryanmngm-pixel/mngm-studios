import assert from "node:assert/strict";
import process from "node:process";
import { afterEach, beforeEach, test } from "node:test";
import handler from "../api/gcp-alert.js";

const realFetch = globalThis.fetch;
const id = "0b6f7c1e-2f7e-4c39-9d0b-6a5a3b1c2d4e";
let alerts, emails, failures;

beforeEach(() => {
  Object.assign(process.env, { RESEND_API_KEY: "test", GCP_ALERT_TO: "team@example.com" });
  alerts = { [id]: "registration" };
  emails = [];
  failures = 0;
  globalThis.fetch = async (url, { body, headers }) => {
    if (url.endsWith("/gcp_claim_alert")) {
      const { p_id } = JSON.parse(body);
      const kind = alerts[p_id] ?? null;
      delete alerts[p_id];
      return { ok: true, json: async () => kind };
    }
    if (failures-- > 0) return { ok: false, status: 500 };
    emails.push({ ...JSON.parse(body), key: headers["Idempotency-Key"] });
    return { ok: true };
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function call(body, method = "POST") {
  const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
  await handler({ method, body }, res);
  return res;
}

test("a registration emails the team once", async () => {
  assert.equal((await call({ id })).data.sent, true);
  assert.equal((await call({ id })).code, 404);
  assert.equal(emails.length, 1);
  assert.deepEqual(emails[0].to, ["team@example.com"]);
  assert.match(emails[0].text, /guatemalachildrensproject\.org\/dev/);
});

test("a website message says so", async () => {
  alerts[id] = "message";
  await call({ id });
  assert.equal(emails[0].subject, "New message from the website");
});

test("made-up or missing ids send nothing", async () => {
  assert.equal((await call({ id: id.replace("0b", "ff") })).code, 404);
  assert.equal((await call({ id: "x" })).code, 400);
  assert.equal((await call(undefined)).code, 400);
  assert.equal((await call({ id }, "GET")).code, 405);
  assert.equal(emails.length, 0);
});

test("an email hiccup is retried with the same key, and a lasting failure is reported", async () => {
  failures = 2;
  assert.equal((await call({ id })).data.sent, true);
  assert.equal(emails[0].key, id);
  alerts[id] = "registration";
  failures = 9;
  assert.equal((await call({ id })).code, 502);
});
