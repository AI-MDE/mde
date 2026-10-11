# MDE Tutorial

## Build with Engineering Knowledge. Prove with Evidence.

**Method Driven Engineering (MDE)** gives AI the engineering knowledge
to build an application and the verification framework to prove what it
built.

This tutorial walks through building a simple **Service Management
application** with MDE. Three kinds of knowledge play different roles:

1. **Engineering Method** — reusable engineering knowledge: the Metamodel,
   Features, Targets, Strategies, verification rules, and engineering practices
   that guide AI in *how to engineer* an application.
2. **Application Knowledge (Specs)** — structured Requirements, Design, and
   Architecture that describe *this application*. AI helps capture and evolve
   this knowledge through requirements engineering and conversation.
3. **Domain Knowledge** — reusable Industry Patterns that help AI understand
   the business domain and inform the Requirements.

MDE then verifies important claims about the resulting application and preserves
durable **Evidence** of what was actually demonstrated.

![How MDE works: Domain Knowledge and Method guide the AI Agent, which reads and writes Specs and the App while Work tracks the current Goal, Step, and Status. Verification and Audit produce Evidence.](../overview.png)

*Figure: MDE overview — Method guides the AI; Domain Knowledge informs
Requirements; Specs hold application knowledge; the Agent creates the App and
Evidence records demonstrated results.*

MDE is not simply a better prompt for generating code. It creates an
engineering environment in which AI can understand what must be built,
use reusable engineering knowledge while building it, and demonstrate
that the result satisfies the intended requirements.

------------------------------------------------------------------------

# What We Will Build

Our example is a **Service Management application** for a company that
schedules technicians to perform services for customers.

The application manages Customers, Technicians, Service Requests,
Appointments, Service Types, and Technician Qualifications.

Users must be able to register customers, create service requests,
assign qualified technicians, schedule appointments, track status, and
record completed work.

Important business rules include:

-   A technician cannot have overlapping appointments.
-   Only qualified technicians can be assigned to specialized services.
-   Completed service requests cannot be modified without authorization.
-   Changes to service-request status must be traceable.

**\[SCREENSHOT 01 --- Completed Service Management application\]**

------------------------------------------------------------------------

# 1. Start an MDE Application

Create a new MDE application and describe what you want to build:

> Build a web application for managing customers, technicians, service
> requests, and appointments. The system must support technician
> assignment, scheduling, status tracking, and service completion.

A typical project contains:

``` text
service-management/
├── mde.json
├── method/
├── specs/
│   ├── requirements/
│   ├── architecture/
│   ├── design/
│   ├── technology/
│   └── integrations/
├── work/
├── app/
└── evidence/
```

**Specs** contain durable application knowledge. **Method** contains
reusable engineering knowledge and guidance. **Work** records the
current Goal and activity. **App** contains the implementation.
**Evidence** records what has been verified.

**\[SCREENSHOT 02 --- New MDE application\]**

**\[SCREENSHOT 03 --- MDE project structure\]**

------------------------------------------------------------------------

# 2. Define the Goal

Start with:

> Create a working prototype of a Service Management application to
> validate its business model, workflows, and user interface.

Choose a Strategy appropriate to the Goal:

  -----------------------------------------------------------------------
  Strategy                            Purpose
  ----------------------------------- -----------------------------------
  Prototype                           Explore and validate rapidly

  Guided                              Build with engineering guidance and
                                      delayed formal verification

  Controlled                          Build with stronger controls and
                                      verification throughout
  -----------------------------------------------------------------------

For this Goal, select **Prototype**.

A prototype does not need the same controls and Evidence as a production
release. The Strategy lets the engineering approach match the Goal.

**[SCREENSHOT 04 — Goal and Strategy selection]**

![MDE Work Model showing Goal, Strategy, Step, Target, Output, Verification, Audit, and Evidence.](../work-model.png)

*Figure: The Work Model. The Goal selects a Strategy; Strategy defines the
Step; the Step receives the filtered Target and relevant Specs. Verification,
Audit, and application outputs contribute durable Evidence.*

------------------------------------------------------------------------

# 3. Turn the Idea into Requirements

Ask:

> Analyze these requirements. Identify the main business entities, use
> cases, relationships, and business rules. Show me the proposed model
> before proceeding.

The AI is not starting from an empty prompt. MDE supplies engineering
knowledge describing how useful requirements are structured.

Likely entities include Customer, Technician, ServiceRequest,
Appointment, ServiceType, and Qualification.

Relationships include:

-   A Customer has Service Requests.
-   A Service Request has Appointments.
-   An Appointment is assigned to a Technician.
-   A Technician has Qualifications.
-   A Service Type requires Qualifications.

**\[SCREENSHOT 05 --- Requirements model\]**

> **AI is using engineering knowledge to turn an informal request into
> durable application knowledge.**

------------------------------------------------------------------------

# 4. Capture Business Behavior

Entities describe information. Use cases and business rules describe
behavior.

## Schedule Appointment

**Actor:** Dispatcher

**Preconditions:** A Service Request exists and the required Service
Type is known.

**Main flow:**

1.  Select a Service Request.
2.  Find suitable technicians.
3.  Select a technician and time.
4.  Verify qualifications.
5.  Check scheduling conflicts.
6.  Create the Appointment.
7.  Confirm the schedule.

If the technician is unavailable or unqualified, reject the appointment.

Business rules include:

-   **BR-001 --- Technician Qualification:** the assigned technician
    must possess the required qualifications.
-   **BR-002 --- Scheduling Conflict:** a technician cannot have
    overlapping appointments.
-   **BR-003 --- Completion:** a Service Request cannot be completed
    until required service activities are complete.

**\[SCREENSHOT 06 --- Use-case diagram\]**

**\[SCREENSHOT 07 --- Detailed use case\]**

These specifications become engineering knowledge used to build the
application---and later tell us what must be verified.

------------------------------------------------------------------------

# 5. Apply Reusable Engineering Knowledge

Requirements describe this application. MDE also provides reusable
engineering knowledge accumulated independently of it.

The ServiceRequest requirements may suggest:

  Engineering concern      Purpose
  ------------------------ ---------------------------------------
  Authorization            Control who may perform operations
  Status History           Preserve significant state changes
  Optimistic Concurrency   Prevent conflicting updates
  Audit Trail              Record important business actions
  Restricted Deletion      Protect records that must be retained

MDE can provide what each concern means, when it applies, implementation
guidance, expected guarantees, and verification rules.

The selected Architecture determines how the AI realizes that knowledge
in the chosen stack.

**[SCREENSHOT 08 — Engineering Feature recommendations]**

![MDE Method Model showing how the Metamodel structures Specs and how Features compile into Targets.](../method-model.png)

*Figure: The Method Model. The Metamodel structures Specs. Reusable Features
are assembled into Targets, while directly applied Features attach engineering
knowledge to specific specification concepts.*

> **AI provides intelligence. MDE provides organized engineering
> knowledge that the AI can apply.**

------------------------------------------------------------------------

# 6. Prototype the Application

Ask:

> Create a prototype showing the main navigation, customer management,
> service requests, technician scheduling, and service-request details.

The objective is rapid feedback: Is the business model right? Are
entities missing? Do workflows make sense? Are the screens useful?

**\[SCREENSHOT 09 --- Prototype dashboard\]**

**\[SCREENSHOT 10 --- Service Requests\]**

**\[SCREENSHOT 11 --- Technician Scheduling\]**

Feedback updates the Specs. The application and its engineering
knowledge evolve together.

------------------------------------------------------------------------

# 7. Move from Prototype to Build

Change the Goal:

> Build the Service Management application using the validated
> requirements.

Select the **Guided Strategy**.

MDE assesses the existing prototype and determines what additional
engineering work is required. A working prototype is useful input, but
it does not automatically prove that the application satisfies the new
Goal.

**\[SCREENSHOT 12 --- Build Goal / Guided Strategy\]**

------------------------------------------------------------------------

# 8. Select the Architecture

For example:

-   Frontend: React
-   Backend: NestJS / TypeScript
-   Database: PostgreSQL
-   Persistence: Plain SQL

Architecture defines more than technologies. It establishes how
components work together and their responsibilities.

For example, entity implementations own or coordinate business behavior,
controllers handle HTTP interaction, persistence components manage
database access, reusable Features are shared appropriately, and
transactions preserve business consistency.

**\[SCREENSHOT 13 --- Architecture selection\]**

**\[SCREENSHOT 14 --- Architecture diagram\]**

> **Strategy governs how engineering work is performed. Architecture
> governs how the application is structured.**

------------------------------------------------------------------------

# 9. Build the Application

We now have Requirements, business rules, use cases, Architecture,
Features, Targets, and a Strategy.

Ask:

> Implement the Service Management application using the selected
> Architecture and Guided Strategy.

The AI produces code appropriate to the selected stack: schemas, entity
implementations, business rules, APIs, UI components, navigation,
integrations, and tests.

MDE does not require one universal code generator. It supplies
engineering knowledge and architectural constraints; AI performs the
implementation.

**\[SCREENSHOT 15 --- AI implementing the application\]**

**\[SCREENSHOT 16 --- Running application\]**

------------------------------------------------------------------------

# 10. Ask the Important Question: How Do We Know?

An AI coding system might now say:

> Done. The application is implemented.

MDE asks:

> **How do we know?**

Building and verifying are different activities.

Requirements, Features, and Targets establish claims about what should
be true. Verification tests those claims. Evidence records what was
actually demonstrated.

------------------------------------------------------------------------

# 11. Verify Business Requirements

Take the rule:

> A technician cannot have overlapping appointments.

A meaningful verification can:

1.  Create an appointment.
2.  Attempt another overlapping appointment for the same technician.
3.  Verify rejection.
4.  Verify the correct business response.
5.  Confirm that the rejected appointment was not persisted.

Now we have more than code that appears to contain a scheduling check.
We have evidence of required behavior.

**\[SCREENSHOT 17 --- Business-rule verification\]**

------------------------------------------------------------------------

# 12. Verify the User Experience

For an application with a UI, verify important workflows through the
browser.

For example:

1.  Open a Service Request.
2.  Select Schedule Appointment.
3.  Choose a technician.
4.  Choose a time.
5.  Submit.
6.  Confirm the appointment appears.
7.  Verify stored data.

Depending on the applicable Target, browser tests can retain screenshots
as Evidence.

**\[SCREENSHOT 18 --- Browser test running\]**

**\[SCREENSHOT 19 --- Browser verification screenshots\]**

An API test alone cannot prove that a user can complete the workflow
through the application.

------------------------------------------------------------------------

# 13. Verify the Architecture

The application should also respect its selected Architecture.

Architecture verification can ask:

-   Are business rules implemented in appropriate components?
-   Is persistence implemented according to the selected approach?
-   Are reusable Features duplicated unnecessarily?
-   Are controllers taking responsibilities that belong elsewhere?
-   Are transaction boundaries consistent with business operations?
-   Has the AI introduced technology contrary to the Architecture?

Some checks can be deterministic. Others may require an independent AI
audit.

**\[SCREENSHOT 20 --- Architecture audit\]**

> MDE does not merely tell AI about the Architecture. It can check
> whether the resulting application follows it.

------------------------------------------------------------------------

# 14. Verification, Audit, and Review

**Verification** uses executable checks to establish specific claims
wherever possible.

**Audit** uses an independent AI to judge concerns that deterministic
tests cannot adequately establish.

**Review** is the user's evaluation and decision.

Verification and audit inform the user. They do not replace the user.

------------------------------------------------------------------------

# 15. Evidence

MDE treats Evidence as a first-class engineering result.

Evidence can record:

-   the requirement or engineering claim;
-   the check performed;
-   the application version tested;
-   the result;
-   test reports;
-   browser screenshots;
-   coverage;
-   audit findings;
-   unresolved failures;
-   waivers or accepted limitations.

Useful states include **Passed**, **Failed**, **Not Run**, **Not
Applicable**, and **Waived**.

An unexecuted test is never reported as passed.

**\[SCREENSHOT 21 --- Evidence report\]**

**\[SCREENSHOT 22 --- Evidence linked to a requirement\]**

``` text
Requirement
     |
     v
Implementation
     |
     v
Verification
     |
     v
Evidence
```

------------------------------------------------------------------------

# 16. Make a Change

Suppose the business adds:

> High-priority Service Requests must be assigned to a qualified
> technician within two hours.

Ask:

> Add support for high-priority Service Requests. Analyze the impact
> before implementing the change.

The AI now has accumulated engineering knowledge: requirements,
entities, rules, use cases, Features, Architecture, Design,
implementation, and verification requirements.

The change may affect ServiceRequest, technician assignment, scheduling,
dashboards, notifications, and tests.

**\[SCREENSHOT 23 --- Change impact analysis\]**

**\[SCREENSHOT 24 --- Updated application\]**

After implementation, verification runs against affected claims and new
Evidence shows whether the changed application still satisfies its Goal.

------------------------------------------------------------------------

# 17. The MDE Engineering Loop

``` text
              Requirements
                   +
          Engineering Knowledge
                   |
                   v
                  AI
                   |
                   v
              Application
                   |
                   v
              Verification
                   |
                   v
                Evidence
                   |
          Does it meet the Goal?
              /           \
            No             Yes
            |               |
            v               v
         Improve          Release
            |
            +------> Engineering Knowledge
```

Every iteration can improve both the application and the knowledge used
to engineer it.

------------------------------------------------------------------------

# 18. The Two Ideas to Remember

## Engineering Knowledge

MDE supplies organized knowledge that includes requirements, business
rules, use cases, Meta-models, Architecture, Design, reusable Features,
Targets, engineering practices, and industry patterns.

It is explicit, reusable, inspectable, and evolves with the application.

``` text
General AI
    +
Application Knowledge
    +
Engineering Knowledge
    =
Engineering Agent
```

## Verification & Evidence

AI saying that something works is not proof.

MDE connects important engineering claims to verification and preserves
the results as Evidence.

``` text
What should be true
        |
        v
   Verification
        |
        v
What was demonstrated
        |
        v
     Evidence
```

> **Give AI the engineering knowledge to build the right application,
> then verify the important claims and preserve the evidence.**

------------------------------------------------------------------------

# 19. MDE in One Picture

Without MDE:

``` text
Prompt -> AI -> Code
```

With MDE:

``` text
                 Goal
                  |
                  v
Requirements + Engineering Knowledge
                  |
                  v
                 AI
                  |
                  v
             Application
                  |
                  v
             Verification
                  |
                  v
               Evidence
                  |
                  v
           Improve / Release
```

The objective is not more process.

The objective is **better engineering knowledge going into AI and
trustworthy evidence coming out.**

------------------------------------------------------------------------

# Continue Exploring MDE

Use MDE to prototype applications, build production systems, incorporate
industry patterns, evolve existing applications, change Strategy as the
Goal changes, audit implementations against Architecture, verify
Features and business rules, and preserve Evidence across releases.

MDE turns AI application development from a sequence of prompts into a
continuing engineering process.

------------------------------------------------------------------------

## Method Driven Engineering

**Engineering Knowledge -\> AI -\> Application -\> Verification -\>
Evidence**

*Interface exposes. Workflow governs. Method guides. Specs define. Plans
change. App evolves.*
