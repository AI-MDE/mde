
## Objective

Capture the HR demo business model through discovery.

## Background

After the plan starts, the AI asks targeted questions to fill the business-analysis spec.

## User Input / AI Command

The AI asks:

```text
To fill out the scope, I need a few things from you. Let's start with the most important:

1. What's the business context? Internal corporate HR, an HR SaaS product, a specific industry?
2. Which HR functions should we cover? e.g. recruitment, onboarding, employee records, leave, payroll, performance,
   offboarding, benefits, training, time & attendance - all of these, or a subset?
3. Who are the main user roles?

Feel free to answer all at once or one at a time - I'll capture everything into the scope as we go.
```

## Feedback

The tabs below show various feedback that you can view.

=== "claude Code"

![Question 1](../04-business-analysis/claude%20q1.png)
![Question 2](../04-business-analysis/claude%20q2.png)
![Question 3](../04-business-analysis/claude%20q3.png)
![Question 4](../04-business-analysis/claude%20q4.png)



=== "My Response"

```text
This is an internal system for a consulting organization.
Functions include: employee records, performance, assignment to project contracts.
Roles are: Employee, HR-Admin, Manager.
```

=== "Plan State"

At any time I can ask the AI agent:

```input
> mde show
```

```text
Plan 001 - business-analysis-for-an-hr-management-system   (draft, phase: start)

    Intent 1. HR Management System Business Analysis
      Scope: employee records, performance management, project contract
             assignment; three roles (Employee, HR-Admin, Manager);
             business rules, capabilities, workflows, entities, use cases
      Captured: scope.md (intent + scope + requirements + business rules)

    Open questions: 5
    Next: mde go
```

## Step Artifacts

=== "Plan Artifacts"

$show path plans/001-conduct-business-analysis-for-hr-management-system

=== "Files Changed"

No separate file diff is shown for the question-answer exchange.

