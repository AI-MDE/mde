-- Generated from app/specs/entities. Do not add application behavior here.
-- PostgreSQL 14+ (gen_random_uuid is built in).
BEGIN;

CREATE SCHEMA IF NOT EXISTS "mdex";
SET search_path TO "mdex", public;

CREATE TABLE "department" (
  "department_id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "manager" uuid,
  "created_at" timestamptz,
  "created_by" text,
  "updated_at" timestamptz,
  "updated_by" text,
  CONSTRAINT "pk_department" PRIMARY KEY ("department_id")
);

CREATE TABLE "employee_assignment" (
  "assignment_id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "project" uuid NOT NULL,
  "employee" uuid NOT NULL,
  "allocation" numeric NOT NULL,
  "role" text NOT NULL,
  "status" text DEFAULT 'Active',
  "start_date" date NOT NULL,
  "end_date" date,
  CONSTRAINT "pk_employee_assignment" PRIMARY KEY ("assignment_id"),
  CONSTRAINT "ck_employee_assignment_status" CHECK ("status" IN ('Active', 'Completed'))
);

CREATE TABLE "employee_skill" (
  "employee_skill_id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "employee" uuid NOT NULL,
  "skill" uuid NOT NULL,
  "level" text NOT NULL,
  CONSTRAINT "pk_employee_skill" PRIMARY KEY ("employee_skill_id"),
  CONSTRAINT "ck_employee_skill_level" CHECK ("level" IN ('Beginner', 'Intermediate', 'Advanced', 'Expert'))
);

CREATE TABLE "employee" (
  "employee_id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "email" text NOT NULL,
  "department" uuid,
  "status" text DEFAULT 'Active',
  "created_at" timestamptz,
  "created_by" text,
  "updated_at" timestamptz,
  "updated_by" text,
  "phone" text,
  "job_title" text,
  "hire_date" date,
  CONSTRAINT "pk_employee" PRIMARY KEY ("employee_id")
);

CREATE TABLE "leave" (
  "leave_id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "employee" uuid NOT NULL,
  "leave_type" text NOT NULL,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "notes" text,
  "status" text DEFAULT 'Requested',
  CONSTRAINT "pk_leave" PRIMARY KEY ("leave_id"),
  CONSTRAINT "ck_leave_leave_type" CHECK ("leave_type" IN ('Vacation', 'Sick', 'Parental', 'Personal', 'Other')),
  CONSTRAINT "ck_leave_status" CHECK ("status" IN ('Requested', 'Approved', 'Rejected', 'Cancelled'))
);

CREATE TABLE "performance_review" (
  "performance_review_id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "employee" uuid NOT NULL,
  "review_date" date NOT NULL,
  "rating" text NOT NULL,
  "summary" text NOT NULL,
  "status" text DEFAULT 'Draft',
  "reviewer" uuid NOT NULL,
  "review_period" text NOT NULL,
  "feedback" text,
  CONSTRAINT "pk_performance_review" PRIMARY KEY ("performance_review_id"),
  CONSTRAINT "ck_performance_review_rating" CHECK ("rating" IN ('Needs Improvement', 'Meets Expectations', 'Exceeds Expectations', 'Outstanding')),
  CONSTRAINT "ck_performance_review_status" CHECK ("status" IN ('Draft', 'Completed'))
);

CREATE TABLE "project" (
  "project_id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "status" text DEFAULT 'Active',
  "client" text NOT NULL,
  "start_date" date,
  "end_date" date,
  CONSTRAINT "pk_project" PRIMARY KEY ("project_id"),
  CONSTRAINT "ck_project_status" CHECK ("status" IN ('Planned', 'Active', 'Completed', 'On Hold', 'Cancelled'))
);

CREATE TABLE "skill" (
  "skill_id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "status" text DEFAULT 'Active',
  CONSTRAINT "pk_skill" PRIMARY KEY ("skill_id"),
  CONSTRAINT "ck_skill_status" CHECK ("status" IN ('Active', 'Retired'))
);

ALTER TABLE "department"
  ADD CONSTRAINT "fk_department_manager"
  FOREIGN KEY ("manager") REFERENCES "employee" ("employee_id");

ALTER TABLE "employee_assignment"
  ADD CONSTRAINT "fk_employee_assignment_project"
  FOREIGN KEY ("project") REFERENCES "project" ("project_id");

ALTER TABLE "employee_assignment"
  ADD CONSTRAINT "fk_employee_assignment_employee"
  FOREIGN KEY ("employee") REFERENCES "employee" ("employee_id");

ALTER TABLE "employee_skill"
  ADD CONSTRAINT "fk_employee_skill_employee"
  FOREIGN KEY ("employee") REFERENCES "employee" ("employee_id");

ALTER TABLE "employee_skill"
  ADD CONSTRAINT "fk_employee_skill_skill"
  FOREIGN KEY ("skill") REFERENCES "skill" ("skill_id");

ALTER TABLE "employee"
  ADD CONSTRAINT "fk_employee_department"
  FOREIGN KEY ("department") REFERENCES "department" ("department_id");

ALTER TABLE "leave"
  ADD CONSTRAINT "fk_leave_employee"
  FOREIGN KEY ("employee") REFERENCES "employee" ("employee_id");

ALTER TABLE "performance_review"
  ADD CONSTRAINT "fk_performance_review_employee"
  FOREIGN KEY ("employee") REFERENCES "employee" ("employee_id");

ALTER TABLE "performance_review"
  ADD CONSTRAINT "fk_performance_review_reviewer"
  FOREIGN KEY ("reviewer") REFERENCES "employee" ("employee_id");

CREATE TABLE "entity_history" (
  "history_id" bigint GENERATED ALWAYS AS IDENTITY,
  "entity_name" text NOT NULL,
  "record_id" uuid NOT NULL,
  "action" text NOT NULL,
  "recorded_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actor" text NOT NULL,
  "record" jsonb NOT NULL,
  CONSTRAINT "pk_entity_history" PRIMARY KEY ("history_id"),
  CONSTRAINT "ck_entity_history_action" CHECK ("action" IN ('create', 'update', 'delete', 'transition'))
);

CREATE INDEX "ix_entity_history_record" ON "entity_history" ("entity_name", "record_id", "recorded_at");

COMMIT;
