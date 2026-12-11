import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { RequestGuard, RefusalReason } from "../src/core/server/RequestGuard.ts";
import { CorsPolicy } from "../src/core/server/CorsPolicy.ts";

// A request as the guard reads it: only its headers.
const request = (headers) => ({ headers });

test("request guard: this machine's names and any IP address are known hosts; another name is refused", () => {
  const guard = new RequestGuard();
  for (const host of ["localhost:3091", "127.0.0.1:3091", "[::1]:3091", "192.168.1.20:3091", "LOCALHOST"]) {
    assert.equal(guard.refusal(request({ host })), null, host);
  }
  assert.equal(guard.refusal(request({ host: "attacker.example:3091" })), RefusalReason.UnknownHost, "a DNS-rebinding page arrives under its own name");
  assert.equal(new RequestGuard(["workbench.lan"]).refusal(request({ host: "workbench.lan:3091" })), null, "a configured name is known");
});

test("@holds:cross-site-refused @never:cross-site-refused request guard: a cross-site request is refused, even with no Origin; same-origin, same-site and typed URLs pass", () => {
  const guard = new RequestGuard();
  const host = "127.0.0.1:3091";
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "cross-site" })), RefusalReason.CrossSite, "an <img> on another site sends no Origin");
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "cross-site", origin: "https://evil.example" })), RefusalReason.CrossSite);
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "same-origin" })), null);
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "same-site", origin: "http://localhost:5173" })), null, "a local development frontend");
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "none" })), null, "a typed URL or a bookmark");
  assert.equal(guard.refusal(request({ host })), null, "a command-line client sends no Sec-Fetch-Site");
});

test("request guard: a cross-site origin the runtime's CORS policy allows passes", () => {
  const guard = new RequestGuard([], new CorsPolicy("https://app.example.com"));
  const host = "127.0.0.1:3091";
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "cross-site", origin: "https://app.example.com" })), null);
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "cross-site", origin: "https://other.example" })), RefusalReason.CrossSite);
});

test("request guard: built from the environment, with the listening host and MDE_WORKBENCH_ALLOWED_HOSTS", () => {
  const guard = RequestGuard.fromEnvironment("workbench.local", { MDE_WORKBENCH_ALLOWED_HOSTS: "mde.lan, other.lan" });
  for (const host of ["workbench.local:3091", "mde.lan", "other.lan:80"]) assert.equal(guard.refusal(request({ host })), null, host);
  assert.equal(guard.refusal(request({ host: "nope.lan" })), RefusalReason.UnknownHost);
});

test("the Workbench listens on this machine only by default", () => {
  const main = fs.readFileSync(fileURLToPath(new URL("../src/server/main.ts", import.meta.url)), "utf8");
  assert.match(main, /process\.env\.MDE_WORKBENCH_HOST \|\| "127\.0\.0\.1"/);
  assert.doesNotMatch(main, /\|\| "0\.0\.0\.0"/);
});

test("@holds:local-link-passes request guard: a link followed from a local page (no Origin, its Referer local) passes; another site's stays refused", () => {
  const guard = new RequestGuard();
  const host = "localhost:3091";
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "cross-site", referer: "http://127.0.0.1:4046/?page=x" })), null, "the application at 127.0.0.1, another site than localhost");
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "cross-site", referer: "https://evil.example/page" })), RefusalReason.CrossSite);
  assert.equal(guard.refusal(request({ host, "sec-fetch-site": "cross-site", referer: "not a url" })), RefusalReason.CrossSite);
});
