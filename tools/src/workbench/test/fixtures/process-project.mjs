// A project for the Executable workflow Feature's checks (process-checks.test.js): roles, an entity,
// an executable workflow, and its design (entities, events, subscriptions, processes, the BPMN).
import fs from 'node:fs';
import path from 'node:path';

export function processProject(dir) {
fs.rmSync(dir, { recursive: true, force: true });
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), typeof text === 'string' ? text : JSON.stringify(text, null, 2)); };
write('mde.json', { type: 'mde', specs: './specs', app: './app', work: './work', method: './method' });
write('specs/requirements/roles/assessor.md', '---\ntype: role\ntitle: Assessor\nid: assessor\n---\n');
write('specs/requirements/roles/clerk.md', '---\ntype: role\ntitle: Clerk\nid: clerk\n---\n');
write('specs/requirements/capabilities/claims/claim/claim.md', ['---', 'type: entity', 'title: Claim', '---', '', '# Claim', '', '## Operations', '', '- **Create** — register it', '- **Read** — view it', '- **Verify Coverage** — whether the policy covers it', ''].join('\n'));
write('specs/requirements/capabilities/claims/use-cases/assess-claim.md', ['---', 'type: use-case', 'title: Assess a claim', '---', '', '## Actors', '', '- [Assessor](../../../roles/assessor.md)', '', '## Flow', '', '1. The Assessor reads the claim.', '   - [Claim](../claim/claim.md) — Read', ''].join('\n'));
write('specs/requirements/capabilities/claims/workflows/handle-claim.md', ['---', 'type: workflow', 'title: Handle a claim', 'executable: true', '---', '', '# Handle a claim', '',
  '## Trigger', '', 'A claim is submitted ([Claim Submitted](../overview.md#claim-submitted)).', '',
  '## Steps', '', '| Step | Role | Does | Reaches |', '|---|---|---|---|',
  '| Verify coverage | System | [Claim — Verify coverage](../claim/claim.md#operations) | |',
  '| Assess the claim | [Assessor](../../../roles/assessor.md) | [Assess a claim](../use-cases/assess-claim.md) | |',
  '| **Waits** for Payment Confirmed, at most 30 days | [Clerk](../../../roles/clerk.md) | | |', '',
  '## Outcomes', '', '- **Settled** — the claim is paid.', '- **Rejected** — the policy does not cover it.', '- **Lapsed** — no payment came in time.', '',
  '## Exceptions / Alternate Paths', '', '- **At Verify coverage, the claim is not covered** — → **Rejected**.', '- **At Waits for Payment Confirmed, 30 days pass** — → **Lapsed**.', ''].join('\n'));
const bpmn = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:camunda="http://camunda.org/schema/1.0/bpmn" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" id="handle-claim-definitions" targetNamespace="http://ai-mde.dev/bpmn">
  <bpmn:message id="PaymentConfirmed" name="payment-confirmed" />
  <bpmn:process id="HandleClaim" name="Handle a claim" isExecutable="true">
    <bpmn:startEvent id="Start"><bpmn:outgoing>toVerify</bpmn:outgoing></bpmn:startEvent>
    <bpmn:serviceTask id="VerifyCoverage" name="Verify coverage" implementation="Claim.verifyCoverage"><bpmn:incoming>toVerify</bpmn:incoming><bpmn:outgoing>toCovered</bpmn:outgoing></bpmn:serviceTask>
    <bpmn:exclusiveGateway id="Covered" default="covered"><bpmn:incoming>toCovered</bpmn:incoming><bpmn:outgoing>covered</bpmn:outgoing><bpmn:outgoing>notCovered</bpmn:outgoing></bpmn:exclusiveGateway>
    <bpmn:userTask id="AssessTheClaim" name="Assess the claim" camunda:candidateGroups="assessor"><bpmn:incoming>covered</bpmn:incoming><bpmn:outgoing>toWait</bpmn:outgoing></bpmn:userTask>
    <bpmn:eventBasedGateway id="PaymentOrDeadline"><bpmn:incoming>toWait</bpmn:incoming><bpmn:outgoing>toPayment</bpmn:outgoing><bpmn:outgoing>toDeadline</bpmn:outgoing></bpmn:eventBasedGateway>
    <bpmn:intermediateCatchEvent id="WaitsForPaymentConfirmed" name="Waits for Payment Confirmed, at most 30 days"><bpmn:incoming>toPayment</bpmn:incoming><bpmn:outgoing>toSettled</bpmn:outgoing><bpmn:messageEventDefinition messageRef="PaymentConfirmed" /></bpmn:intermediateCatchEvent>
    <bpmn:intermediateCatchEvent id="ThirtyDays" name="30 days pass"><bpmn:incoming>toDeadline</bpmn:incoming><bpmn:outgoing>toLapsed</bpmn:outgoing><bpmn:timerEventDefinition><bpmn:timeDuration>P30D</bpmn:timeDuration></bpmn:timerEventDefinition></bpmn:intermediateCatchEvent>
    <bpmn:endEvent id="Settled" name="Settled"><bpmn:incoming>toSettled</bpmn:incoming></bpmn:endEvent>
    <bpmn:endEvent id="Rejected" name="Rejected"><bpmn:incoming>notCovered</bpmn:incoming></bpmn:endEvent>
    <bpmn:endEvent id="Lapsed" name="Lapsed"><bpmn:incoming>toLapsed</bpmn:incoming></bpmn:endEvent>
    <bpmn:sequenceFlow id="toVerify" sourceRef="Start" targetRef="VerifyCoverage" />
    <bpmn:sequenceFlow id="toCovered" sourceRef="VerifyCoverage" targetRef="Covered" />
    <bpmn:sequenceFlow id="covered" sourceRef="Covered" targetRef="AssessTheClaim" />
    <bpmn:sequenceFlow id="notCovered" sourceRef="Covered" targetRef="Rejected"><bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">$(data.covered === false)</bpmn:conditionExpression></bpmn:sequenceFlow>
    <bpmn:sequenceFlow id="toWait" sourceRef="AssessTheClaim" targetRef="PaymentOrDeadline" />
    <bpmn:sequenceFlow id="toPayment" sourceRef="PaymentOrDeadline" targetRef="WaitsForPaymentConfirmed" />
    <bpmn:sequenceFlow id="toDeadline" sourceRef="PaymentOrDeadline" targetRef="ThirtyDays" />
    <bpmn:sequenceFlow id="toSettled" sourceRef="WaitsForPaymentConfirmed" targetRef="Settled" />
    <bpmn:sequenceFlow id="toLapsed" sourceRef="ThirtyDays" targetRef="Lapsed" />
  </bpmn:process>
</bpmn:definitions>
`;
write('specs/design/capabilities/claims/processes/handle-claim.bpmn', bpmn);
const op = { inputs: [], outputs: 'record' };
write('specs/design/capabilities/claims/design.json', {
  type: 'capability-design', capability: 'claims', realizes: 'specs/requirements/capabilities/claims/overview.md',
  entities: { Claim: { operations: { create: op, read: op, verifyCoverage: op } } },
  events: {
    'claim-submitted': { title: 'Claim Submitted', subject: 'Claim', on: ['Claim.create'], facts: [], version: 1 },
    'payment-confirmed': { title: 'Payment Confirmed', subject: 'Claim', on: ['Claim.read'], facts: [], version: 1 },
    'work-item-completed': { title: 'Work Item Completed', subject: 'Claim', on: ['Claim.read'], facts: [], version: 1 },
  },
  subscriptions: {
    'claim-handling-starts': { on: ['claim-submitted'], do: { process: { start: 'handle-claim' } } },
    'process-task-completes': { on: ['work-item-completed'], do: { process: {} } },
    'payment-wakes-claim': { on: ['payment-confirmed'], do: { process: { message: 'payment-confirmed', correlate: 'subject' } } },
  },
  processes: { 'handle-claim': { realizes: 'specs/requirements/capabilities/claims/workflows/handle-claim.md', title: 'Handle a claim', version: '1', file: 'processes/handle-claim.bpmn' } },
});
return dir;
}
