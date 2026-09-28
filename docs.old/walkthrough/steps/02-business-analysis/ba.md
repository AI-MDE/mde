
## Objective

Capture the HR demo business model through discovery.

## Background

In typical SDLC, you start with defining Business Requirements, this is not required in MDE framework, but for this exercise we will define some basic brief requirements


## 1 Starting the plan `mde Start`

```input

   mde start "
   Conduct business analysis for an internal HR management system for a consulting organization.
   Capture the domain, capabilities, business rules, roles, workflows, entities, and use cases 
   Covering employee records, performance management, and assignment of employees to client project."

```

## 2. Feedback

The tabs below show various feedback that you can view.


A new Plan is now created:

● Plan 001-hr-business-analysis is drafted on branch mde/startup.

  What's in the draft

  Scope — 1 intent with 8 in-scope items covering:
  - Business overview, capabilities (employee records, performance management, client project assignment), roles,
  entities, business rules, use cases, workflows, and cross-capability relationships
  - 3 deferred items (design, prototypes, implementation)
  - 3 non-goals (payroll, recruitment, time & attendance)


AI Agent analyzed the user input and came back with some question about our analysis work.

These Questions are recorded and can be answered interactivly as a chat, or at a later point.

```text
 Plan 001-hr-business-analysis is drafted on branch mde/startup.

  What's in the draft

  Scope — 1 intent with 8 in-scope items covering:
  - Business overview, capabilities (employee records, performance management, client project assignment), roles,
  entities, business rules, use cases, workflows, and cross-capability relationships
  - 3 deferred items (design, prototypes, implementation)
  - 3 non-goals (payroll, recruitment, time & attendance)

  Discussion — 2 settled decisions + 5 open questions that will shape the detail:

  ┌─────┬────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
  │  #  │                                                  Question                                                  │
  ├─────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
  │ D3  │ What roles interact with the system beyond HR/managers/employees? (Resource manager? Leadership            │
  │     │ dashboards? Client-side visibility?)                                                                       │
  ├─────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
  │ D4  │ How does performance management relate to project assignments? (Project feedback vs. formal reviews? Can   │
  │     │ poor performance trigger reassignment?)                                                                    │
  ├─────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
  │ D5  │ What is the assignment lifecycle? (Propose vs. approve? Tentative assignments? Bench/available pool?       │
  │     │ Allocation % model?)                                                                                       │
  ├─────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
  │ D6  │ What employee data is in scope? (Skills/certs for project matching? Employment status lifecycle? Reporting │
  │     │  lines?)                                                                                                   │
  ├─────┼────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
  │ D7  │ Are clients and projects first-class entities, or just labeled references to external systems?             │
  └─────┴────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

  ---
  These questions shape the capability depth, entity model, and business rules. You can answer them now (all at once or
  one by one), adjust the scope, or if you're happy with the frame as-is, say mde evaluate to move forward.

```


```input
mde go
```
