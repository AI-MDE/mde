import test from "node:test";
import assert from "node:assert/strict";
import { authorizationDecision, assertAuthorized } from "../src/engine/authorization.ts";

function entityWith(authorization, rules) {
  return { name: "Employee", authorization, rules };
}

test("no authorization policy declared for an operation allows everyone", () => {
  const entity = entityWith({});
  const decision = authorizationDecision(entity, "list", "", undefined);
  assert.equal(decision.allowed, true);
});

test("a declared policy requires a role", () => {
  const entity = entityWith({ create: { "HR-Admin": "Yes" } });
  const decision = authorizationDecision(entity, "create", "", undefined);
  assert.equal(decision.allowed, false);
  assert.match(decision.reason, /role is required/);
});

test("Yes explicitly allows a role", () => {
  const entity = entityWith({ create: { "HR-Admin": "Yes" } });
  assert.equal(authorizationDecision(entity, "create", "HR-Admin", undefined).allowed, true);
});

test("No, or an unlisted role, denies", () => {
  const entity = entityWith({ create: { "HR-Admin": "Yes", Manager: "No" } });
  assert.equal(authorizationDecision(entity, "create", "Manager", undefined).allowed, false);
  assert.equal(authorizationDecision(entity, "create", "Intern", undefined).allowed, false, "a role with no entry is denied, not allowed");
});

test("Conditional with a rule reference is allowed only when the rule's when-clause holds against the record", () => {
  const entity = entityWith(
    { update: { Manager: { value: "Conditional", rule: "active-only" } } },
    { "active-only": { when: { status: "Active" } } }
  );
  assert.equal(authorizationDecision(entity, "update", "Manager", { status: "Active" }).allowed, true);
  assert.equal(authorizationDecision(entity, "update", "Manager", { status: "Terminated" }).allowed, false);
});

test("Conditional with an expression (not yet executable) is denied, not silently allowed", () => {
  const entity = entityWith({ update: { Manager: { value: "Conditional", expression: "record.status === 'Active'" } } });
  const decision = authorizationDecision(entity, "update", "Manager", { status: "Active" });
  assert.equal(decision.allowed, false);
  assert.match(decision.reason, /not executable yet/);
});

test("a malformed Conditional definition (missing rule/expression) is denied, not thrown as a crash", () => {
  const entity = entityWith({ update: { Manager: "Conditional" } });
  const decision = authorizationDecision(entity, "update", "Manager", {});
  assert.equal(decision.allowed, false);
  assert.match(decision.reason, /no condition/);
});

test("assertAuthorized throws a 403 with the decision's reason when denied, and returns quietly when allowed", () => {
  const entity = entityWith({ delete: { "HR-Admin": "Yes" } });
  assert.doesNotThrow(() => assertAuthorized(entity, "delete", "HR-Admin", undefined));
  assert.throws(() => assertAuthorized(entity, "delete", "Manager", undefined), error => {
    assert.equal(error.status, 403);
    assert.match(error.message, /not allowed/);
    return true;
  });
});
