import test from "node:test";
import assert from "node:assert/strict";
import { codexExecArgs } from "../src/ai.js";

for (const sessionId of [undefined, "previously-read-only-thread"]) {
  test(`Codex ${sessionId ? "resume" : "new session"} enables Windows build subprocesses`, () => {
    const args = codexExecArgs(sessionId, { platform: "win32", env: {} });
    assert.deepEqual(args.slice(0, sessionId ? 3 : 1), sessionId ? ["exec", "resume", sessionId] : ["exec"]);
    const overrides = args.flatMap((arg, i) => arg === "-c" ? [args[i + 1]] : []);
    assert.ok(overrides.includes('sandbox_mode="danger-full-access"'));
    assert.ok(overrides.includes('approval_policy="never"'));
    assert.ok(!overrides.some(arg => arg.startsWith("windows.sandbox=")));
    assert.ok(!args.includes("-s"), "resume does not accept the sandbox shorthand");
    assert.ok(!args.includes("--dangerously-bypass-approvals-and-sandbox"));
    assert.ok(args.includes("--json"));
  });
}

test("non-Windows defaults to workspace-write; explicit Windows restrictions remain available", () => {
  assert.ok(codexExecArgs(null, { platform: "linux", env: {} }).includes('sandbox_mode="workspace-write"'));
  for (const mode of ["workspace-write", "read-only"]) {
    for (const session of [null, "existing-thread"]) {
      const args = codexExecArgs(session, { platform: "win32", env: { MDEX_CODEX_SANDBOX_MODE: mode, MDEX_CODEX_WINDOWS_SANDBOX: "elevated" } });
      assert.ok(args.includes(`sandbox_mode="${mode}"`));
      assert.ok(args.includes('windows.sandbox="elevated"'));
    }
  }
});

test("invalid sandbox settings fail before launching Codex", () => {
  assert.throws(() => codexExecArgs(null, { env: { MDEX_CODEX_SANDBOX_MODE: "typo" } }), /Invalid MDEX_CODEX_SANDBOX_MODE/);
  assert.throws(() => codexExecArgs(null, { platform: "win32", env: { MDEX_CODEX_SANDBOX_MODE: "workspace-write", MDEX_CODEX_WINDOWS_SANDBOX: "typo" } }), /Invalid MDEX_CODEX_WINDOWS_SANDBOX/);
});
