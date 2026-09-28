# Entering Business Requirements in MDE

Write the Business Requirements as a simple business story.

1. Begin with a short overview of the business, domain, users, problems, and objectives.
2. Describe what users need to accomplish.
3. Include important business rules and constraints.
4. Explain the required outcomes, not the technical solution.

Do not worry about formal structure. MDE will clarify the story and turn it into structured specifications.

## Suggested Pattern

> **Business context:** [Business name or type] operates in [domain]. It needs to address [business problem]. Its objectives are [desired outcomes]. The main users are [roles].
>
> **Business story:** A [user role] needs to [business activity]. They [describe the normal flow in plain language]. The business requires [important rules, limits, approvals, or exceptions].

## What to Include

- The business and its domain
- The current problem or opportunity
- The desired business outcomes
- The people involved
- What each person needs to accomplish
- Important policies, rules, limits, and exceptions

## What to Avoid

Avoid prescribing:

- Screens and page layouts
- Databases and data structures
- APIs and endpoints
- Programming languages or frameworks
- Other implementation details

Those decisions belong to design and implementation unless they are genuine business constraints.

## Examples

### 1. Consulting Firm

ABC Consulting assigns employees to client projects. It wants to improve staffing visibility, match employees with suitable projects, and prevent over-allocation.

A staffing manager selects an employee and project, enters the role, allocation, and dates, and creates an assignment. An employee's active assignments must not normally exceed 100% of their available capacity.

### 2. Medical Clinic

Greenfield Clinic provides appointments with family doctors and specialists. It wants to reduce scheduling conflicts and make booking easier for patients and receptionists.

A receptionist selects a patient, doctor, appointment type, date, and time. The system must prevent overlapping appointments and allow cancellations according to the clinic's policy.

### 3. Property-Management Company

City Homes manages residential buildings, tenants, leases, and maintenance requests. It wants to respond to repairs faster and give managers visibility into unresolved problems.

A tenant reports a maintenance problem and provides its location, description, and urgency. A property manager assigns it to a technician and tracks it until completion. Emergency requests must receive the highest priority.

### 4. Training Provider

Bright Learning delivers professional courses to individuals and businesses. It wants to manage courses, registrations, instructors, attendance, and completion certificates.

A learner selects an available course and submits a registration. The system must prevent registration when the course is full and issue a certificate only after the learner meets the completion requirements.

### 5. Wholesale Distributor

Northstar Distribution supplies products to retail stores. It wants to manage customer orders, inventory, deliveries, and payment status while reducing order errors.

A sales representative creates an order by selecting a customer, products, and quantities. The system checks product availability and applicable pricing rules before accepting the order. Orders exceeding a customer's credit limit require approval.

### 6. Equipment-Rental Company

QuickRent rents tools and equipment to contractors. It wants to improve equipment availability, reduce booking conflicts, and track returns.

A rental agent selects a customer, equipment, and rental period. The system must confirm availability before accepting the reservation. Late returns may incur additional charges.

### 7. Nonprofit Organization

Community Care coordinates volunteers for community programs. It wants to match volunteers with opportunities and ensure that programs have sufficient support.

A coordinator creates an opportunity and specifies the required skills, location, schedule, and number of volunteers. Volunteers may register only when they meet the requirements and space remains available.

### 8. School Administration

Riverside School manages students, courses, teachers, and class enrollment. It wants to simplify enrollment and prevent timetable conflicts.

An administrator enrolls a student in selected classes. The system must verify prerequisites, available capacity, and schedule compatibility before confirming enrollment.

### 9. Repair-Service Company

Reliable Repairs provides appliance repair services. It wants to schedule technicians efficiently and keep customers informed about their service requests.

A customer-service representative records the appliance, problem, location, and preferred appointment time. The system assigns a qualified, available technician. Urgent requests receive priority.

### 10. Procurement Department

Central Manufacturing purchases materials and services from approved suppliers. It wants to control spending and improve purchase-request approval.

An employee submits a request containing the required items, quantities, purpose, and expected cost. The appropriate manager reviews it. Requests above the department's approval limit must be escalated to a higher authority.

## External References

- [IIBA — Understanding Requirements and Designs](https://www.iiba.org/knowledgehub/the-business-analysis-standard/4-implementing-business-analysis/4-4-understanding-requirements-and-designs/): distinguishes business requirements—goals, objectives, and outcomes—from stakeholder and solution requirements.
- [IIBA — Requirements and Designs](https://www.iiba.org/knowledgehub/business-analysis-body-of-knowledge-babok-guide/2-business-analysis-key-concepts/2-5-requirements-and-designs/): explains that requirements focus on the need, while designs focus on the solution.
- [Agile Alliance — User Stories](https://agilealliance.org/glossary/user-stories/): introduces user stories as functional increments that contribute value to the product.
- [Agile Alliance — User Story Template](https://agilealliance.org/glossary/user-story-template/): describes the common “As a … I want … so that …” format as an optional writing aid.
- [ISO/IEC/IEEE 29148:2018](https://www.iso.org/standard/72089.html): provides an international reference for requirements-engineering processes and requirements information.

