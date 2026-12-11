---
type: design
title: Monitoring — transactions through the tiers, seen from the Workbench
status: proposed
date: 2026-12-10
---

# Monitoring: transactions through the tiers, seen from the Workbench

## Asked (Ralph, 2026-12-10)

From the Workbench, see the transactions going through an application, live: how many pass through each tier,
how long each takes, which fail, and any one followed across the tiers by its correlation ID. Built on the
standard, so it can also go to the tools people already use.

## The tiers

One user action, followed by its correlation ID (built: runtime 0.22.0):

| Tier | What is measured |
|---|---|
| **Page** | The action and its calls (sent with `X-Correlation-Id`; `@omnibuilder/pages`) |
| **API** | Each request: route, entity, operation, role, status, duration |
| **Engine** | Each operation: entity, operation, rules checked, refusal and its rule, duration |
| **Store** | Each read and write: entity, kind, rows, duration; each transaction's commit or rollback, retries |
| **Events** | Each business event recorded; each delivery to a subscriber: attempt, outcome, duration |

## The design

### 1. The runtime records, on OpenTelemetry

- **A trace per request, a span per tier:** `http` → `engine.<Entity>.<operation>` → `store.<read|write>` →
  `events.record`; deliveries are traces of their own, linked to the event's. **The correlation ID is the trace
  ID** when it is a W3C trace ID, else recorded as an attribute (`mde.correlation_id`) on every span.
- **Metrics:** requests, operations, refusals (by rule), store writes and event deliveries counted, with their
  durations, per entity and operation.
- **The OpenTelemetry API only** (`@opentelemetry/api`) in the runtime's code; the SDK is set up at start.
- **Nothing recorded costs a request:** spans and counters are in memory, exported in the background.

### 2. The Workbench shows it, with nothing to install

- **An in-process collector:** the runtime keeps the last N traces (default 1,000) and a minute-by-minute
  window of the metrics (the last hour), served at **`/meta/monitor`**:
  - `GET /meta/monitor`: throughput, latency (p50, p95) and errors per tier and per entity and operation, now and
    over the last hour;
  - `GET /meta/monitor/traces?entity=&operation=&status=&since=`: recent transactions;
  - `GET /meta/monitor/traces/<correlationId>`: one transaction's path, tier by tier;
  - `GET /meta/monitor/stream`: the same, live (server-sent events).
  Read with the super-user's or an administrator's session only.
- **The Workbench's Monitor view** (a component, like the running app's): the tiers as a flow, with the
  transactions per second and their latency on each; the latest transactions, a refusal red with its rule; a
  click opens one transaction's path. It links each entity and operation to its design, and a refusal to its
  rule in the requirements: a monitor that knows the design.

### 3. The tools people use, by configuration

`OTEL_EXPORTER_OTLP_ENDPOINT` in `.env` sends the same traces and metrics by OTLP to any OpenTelemetry tool:
Jaeger, Grafana (Tempo, Prometheus), Datadog, a cloud's. Unset, nothing leaves the process.

### 4. The pages, the first tier

`@omnibuilder/pages` sends `traceparent` (W3C) with each action's calls, so the page's span is the trace's root. The
page's own timings (from click to drawn) go with the next call. Asked of the pages session when this is built.

## Scope and order

1. The runtime: spans and metrics in the API, engine, store and events; `/meta/monitor` with its in-process
   window; the OTLP exporter by `.env`.
2. The Workbench: the Monitor view.
3. The pages: `traceparent`, and the page's own span.

## Open

- **Sampling:** every request recorded (a development or test application), or a share of them in
  production. Proposed: all, and `MDE_MONITOR_SAMPLE` to lower it.
- **Who may read `/meta/monitor`:** the super-user and the administrator role (proposed); or any signed-in user
  on a development application.
- **The dependency:** `@opentelemetry/api` and the SDK packages, about a dozen, in the runtime. The alternative
  is the runtime's own small recorder in the same shape, with OTLP export later. Proposed: OpenTelemetry from
  the start, since that's what makes the data portable.
