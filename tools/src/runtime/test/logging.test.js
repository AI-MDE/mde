// The runtime's log level (MDE_LOG_LEVEL): what each level writes, and a typo refused.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { logLine, setLogLevel, withCorrelationId } from "../src/services/logging.js";

const linesAt = async (level) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "log-")), "runtime.log");
  setLogLevel(level);
  await withCorrelationId(async () => {
    logLine("http", "fault", "error");
    logLine("http", "refused", "warn");
    logLine("http", "→ GET /api/Employee");
    logLine("engine", "create Employee e1", "debug");
  }, file);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim().split("\n") : [];
};

test("logging: each level writes its own lines and those above it, each line naming its level", async () => {
  try {
    assert.deepEqual((await linesAt("error")).map((l) => l.split(" ").slice(2, 4).join(" ")), ["ERROR http"]);
    assert.equal((await linesAt("warn")).length, 2);
    const info = await linesAt(undefined);   // the default
    assert.equal(info.length, 3);
    assert.match(info[2], /\] INFO http → GET \/api\/Employee$/);
    assert.match((await linesAt("DEBUG")).at(-1), /DEBUG engine create Employee e1$/);
    assert.throws(() => setLogLevel("verbose"), /MDE_LOG_LEVEL must be error, warn, info, or debug/);
  } finally { setLogLevel("info"); }
});
