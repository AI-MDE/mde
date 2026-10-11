# MDEX Entity Class

**Status:** Architecture note  
**Purpose:** Define the role of the executable Entity Class in MDEX and relate it to established enterprise application patterns.

## 1. Context

MDEX separates durable application knowledge from its executable implementation.

The semantic Entity model defines what an entity means: its properties, relationships, operations, business rules, states, computed properties, and security policy. Some of this knowledge can be interpreted directly by the MDEX Dynamic Runtime. Other behavior requires custom executable code.

The **Entity Class** is the executable extension point for that custom behavior.

> **The semantic Entity model defines the Entity. The Entity Class supplies custom executable behavior.**

The Entity Class must not become the source of truth for the Entity definition.

## 2. Entity Class Responsibilities

An Entity Class may contain:

- custom operations;
- business-rule and validation methods;
- computed-property implementations;
- security-policy methods;
- other entity-specific behavior that cannot be interpreted generically by the runtime.

Conceptually:

```text
ENTITY KNOWLEDGE
EmployeeAssignment
│
├── Properties
├── Relationships
├── Operations
├── Business Rules
├── States
├── Computed Properties
└── Security Policy
          │
          ▼
ENTITY CLASS
EmployeeAssignment
│
├── Custom Operations
├── Rule / Validation Methods
├── Computed-Property Methods
└── Security-Policy Methods
          │
          ▼
MDEX DYNAMIC RUNTIME
```

## 3. Entity Class Is Not an Object Per Record

MDEX does **not** currently adopt the Active Record model in which each database row is represented by an object instance containing both its data and behavior.

For example, validating twenty EmployeeAssignment records does not require twenty EmployeeAssignment class instances.

Instead, the Entity Class is primarily a **stateless behavior provider for an Entity type**:

```javascript
const behavior = new EmployeeAssignment();

await behavior.employeeAllocationLimit(ctx, row1);
await behavior.employeeAllocationLimit(ctx, row2);
await behavior.employeeAllocationLimit(ctx, row3);
```

It may eventually be implemented with static methods or a shared runtime instance. That is an implementation choice; the architectural distinction is more important:

```text
Entity Model   = semantic definition
Entity Class   = executable behavior for the Entity type
Entity Data    = one or more business records
```

Request- or transaction-specific state belongs in `ctx`. Business values being processed belong in `data`.

## 4. Method Contract: ctx and data

Custom Entity behavior should use an explicit contract such as:

```javascript
method(ctx, data)
```

The two parameters have different responsibilities.

| Parameter | Responsibility |
|---|---|
| `ctx` | Execution environment: current user, roles, tenant, transaction, runtime services, Store access, time, request metadata |
| `data` | Business payload or record being operated on or validated |

The primary business record should not be hidden inside `ctx`.

The context may expose persistence-independent services:

```javascript
ctx.find(...)
ctx.get(...)
ctx.compute(...)
ctx.user
ctx.roles
ctx.tenant
ctx.now
```

It should not expose database-specific implementation details to Entity behavior.

## 5. Business Rules as Independently Executable Methods

Each Business Rule should map to its own independently addressable Entity Class method.

Example:

```javascript
class EmployeeAssignment {
    async employeeAllocationLimit(ctx, data) {
        // deterministic rule implementation
    }
}
```

This allows the same rule to be:

- invoked automatically during an operation;
- run by itself from the Business Rules Editor;
- tested against examples and boundary cases;
- debugged independently;
- reported individually when an operation evaluates several rules.

The runtime composes rules; it does not make the individual rules inseparable.

> **Every Business Rule remains independently executable and testable.**

During rule prototyping, MDEX may generate and test an isolated function first. Once accepted, that function is promoted into the owning Entity Class without changing its semantic responsibility.

## 6. Computed Properties

A computed value is a **first-class semantic property**, even when its implementation is a method.

For example, `Employee.totalAllocation` should be visible to consumers as a property:

```yaml
properties:
  totalAllocation:
    type: number
    computed: true
```

Its implementation may live in the Entity Class:

```javascript
class Employee {
    async computeTotalAllocation(ctx, data) {
        const assignments = await ctx.find("EmployeeAssignment", {
            employee: data.employeeId,
            status: "Active"
        });

        return assignments.reduce(
            (sum, assignment) => sum + assignment.allocation,
            0
        );
    }
}
```

The semantic interface and implementation are therefore different:

```text
Employee.totalAllocation  →  computeTotalAllocation(ctx, data)
semantic property            executable implementation
```

Consumers should not need to know whether a property is stored, calculated from the current record, derived from related entities, or obtained from an external service.

Computed properties may be asynchronous because they may traverse relationships or invoke other runtime services.

A Business Rule can therefore reason in terms of:

```text
Employee.totalAllocation <= 100
```

without duplicating the logic used to calculate total allocation.

## 7. Relationship Traversal

Computed properties and custom behavior may operate across related Entities.

For example:

```text
Employee
   │
   ├── Department
   │
   └── EmployeeAssignment
             │
             └── Project
```

An Employee computed property may aggregate active EmployeeAssignments or derive information from their Projects.

This traversal should go through MDEX runtime/context services rather than directly querying a particular database. This preserves the Store abstraction and allows the same Entity behavior to run against an in-memory Store, PostgreSQL, or another persistence implementation.

## 8. Dynamic Loading and Hot Reload

Entity Classes are application behavior, not MDEX runtime code. MDEX should therefore be able to dynamically load and replace them without restarting the server.

Conceptually:

```text
Entity/Class change
       ↓
Validate
       ↓
Load candidate class
       ↓
Run applicable tests
       ↓
Activate atomically
       ↓
New requests use new version
```

If a new class fails validation or tests, the currently active version should remain available.

Changes to the MDEX framework itself may require a process restart. Changes to interpreted application knowledge or Entity Classes should normally not.

The architecture should remain language-neutral. JavaScript is convenient for the prototype because Node can execute it directly. TypeScript can be supported through compilation or a TypeScript-capable loader without changing the Entity Class contract.

## 9. Relationship to Established Patterns

MDEX deliberately borrows ideas from established enterprise application architecture while not adopting any one pattern unchanged.

### Active Record

Martin Fowler defines **Active Record** as an object wrapping a database row, combining database access with domain logic. A typical Active Record instance corresponds to one row.

MDEX differs deliberately: an Entity Class is not normally instantiated once per persisted record, and persistence is kept behind the MDEX Store/runtime boundary.

Reference: https://martinfowler.com/eaaCatalog/activeRecord.html

### Domain Model

Fowler's **Domain Model** combines data and behavior in an interconnected object model, generally with object instances representing meaningful domain individuals.

MDEX shares the goal of locating behavior according to domain meaning, but separates semantic Entity knowledge, executable Entity behavior, and instance data.

Reference: https://martinfowler.com/eaaCatalog/domainModel.html

### Table Module

Fowler's **Table Module** is particularly relevant. It uses one class/instance to hold the business logic that operates over all rows of a table or view, rather than creating one domain object per row.

The MDEX Entity Class resembles this aspect of Table Module: one behavior provider can operate over many Entity records. MDEX differs because the Entity is semantic rather than necessarily equivalent to a database table, and persistence remains replaceable.

Reference: https://martinfowler.com/eaaCatalog/tableModule.html

### Data Mapper

Fowler's **Data Mapper** separates domain objects from database persistence. This separation is close to MDEX's decision that Entity behavior should use runtime/Store services rather than contain SQL or database-specific persistence logic.

Reference: https://martinfowler.com/eaaCatalog/dataMapper.html

### Unit of Work

Fowler's **Unit of Work** coordinates changes made during a business transaction. MDEX's `ctx` may eventually carry or provide access to a transaction/unit-of-work facility, particularly when an operation, rule, or use case touches several records.

Reference: https://martinfowler.com/eaaCatalog/unitOfWork.html

### Microsoft Entity Framework Core

Entity Framework Core is an object-relational mapper. Its model includes entity types, properties, relationships, keys, generated values, and persistence mapping. EF Core entity instances are read from and written to a database through a `DbContext`.

MDEX's semantic model is broader in purpose: it is intended to describe application knowledge and drive runtime behavior, UI, rules, use cases, verification, and persistence rather than primarily object-relational mapping.

Microsoft EF Core documentation: https://learn.microsoft.com/en-us/ef/

EF Core entity types: https://learn.microsoft.com/en-us/ef/core/modeling/entity-types

EF Core generated and computed properties: https://learn.microsoft.com/en-us/ef/core/modeling/generated-properties

## 10. Key Reference

The most useful general reference for this design discussion is:

**Martin Fowler, _Patterns of Enterprise Application Architecture_ (2002).**

The book describes Active Record, Data Mapper, Domain Model, Table Module, Unit of Work, Identity Map, Service Layer, and related patterns. These give us a vocabulary for explaining where MDEX follows established approaches and where it intentionally differs.

Book and pattern catalog: https://martinfowler.com/books/eaa.html

## 11. Current MDEX Direction

The current direction can be summarized as:

> **The Entity model defines semantic knowledge. The Entity Class provides stateless custom behavior for that Entity type. Entity records remain data. The Dynamic Runtime coordinates execution, and the Store handles persistence.**

And for computed values:

> **Computed values are first-class semantic properties. Their implementation may be asynchronous Entity Class methods and may traverse related Entities, but consumers access them as properties.**

This keeps MDEX dynamic, persistence-independent, independently testable, and suitable for hot reloading as application knowledge evolves.
