const quoteIdentifier = value => `"${String(value).replaceAll('"', '""')}"`;
const quoteLiteral = value => `'${String(value).replaceAll("'", "''")}'`;

const snakeCase = value => String(value)
  .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
  .replace(/[^a-zA-Z0-9]+/g, "_")
  .toLowerCase();

const sqlType = spec => {
  switch (spec.type) {
    case "uuid": return "uuid";
    case "number": return "numeric";
    case "date": return "date";
    case "datetime": return "timestamptz";
    case "boolean": return "boolean";
    case "reference": return "uuid";
    case "enum":
    case "string": return "text";
    default: throw new Error(`Unsupported SQL attribute type: ${spec.type}`);
  }
};

const defaultExpression = spec => {
  if (spec.generated && spec.type === "uuid") return "gen_random_uuid()";
  if (spec.default == null) return undefined;
  if (spec.type === "number") return String(Number(spec.default));
  if (spec.type === "boolean") return spec.default ? "true" : "false";
  return quoteLiteral(spec.default);
};

/**
 * Derives PostgreSQL DDL from semantic entity artifacts. The semantic model is
 * authoritative; this output is a replaceable persistence representation.
 */
export function generatePostgresSchema(entities, { schema = "mdex" } = {}) {
  const entityList = [...entities.values()];
  const lines = [
    "-- Generated from app/specs/entities. Do not add application behavior here.",
    "-- PostgreSQL 14+ (gen_random_uuid is built in).",
    "BEGIN;",
    "",
    `CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(schema)};`,
    `SET search_path TO ${quoteIdentifier(schema)}, public;`,
    ""
  ];

  for (const entity of entityList) {
    const table = quoteIdentifier(snakeCase(entity.name));
    const columns = [];
    const constraints = [];

    for (const [name, spec] of Object.entries(entity.attributes)) {
      const parts = [quoteIdentifier(snakeCase(name)), sqlType(spec)];
      const defaultValue = defaultExpression(spec);
      if (defaultValue !== undefined) parts.push("DEFAULT", defaultValue);
      if (name === entity.key || spec.required) parts.push("NOT NULL");
      columns.push(`  ${parts.join(" ")}`);

      if (spec.type === "enum") {
        const values = (spec.values ?? []).map(quoteLiteral).join(", ");
        constraints.push(`  CONSTRAINT ${quoteIdentifier(`ck_${snakeCase(entity.name)}_${snakeCase(name)}`)} CHECK (${quoteIdentifier(snakeCase(name))} IN (${values}))`);
      }
    }

    constraints.unshift(`  CONSTRAINT ${quoteIdentifier(`pk_${snakeCase(entity.name)}`)} PRIMARY KEY (${quoteIdentifier(snakeCase(entity.key))})`);

    lines.push(`CREATE TABLE ${table} (`, [...columns, ...constraints].join(",\n"), ");", "");
  }

  // Foreign keys are added after all tables exist so circular references work.
  for (const entity of entityList) {
    for (const [name, spec] of Object.entries(entity.attributes)) {
      if (spec.type !== "reference") continue;
      const target = entities.get(spec.entity);
      if (!target) throw new Error(`Unknown reference target: ${entity.name}.${name} -> ${spec.entity}`);
      lines.push(
        `ALTER TABLE ${quoteIdentifier(snakeCase(entity.name))}`,
        `  ADD CONSTRAINT ${quoteIdentifier(`fk_${snakeCase(entity.name)}_${snakeCase(name)}`)}`,
        `  FOREIGN KEY (${quoteIdentifier(snakeCase(name))}) REFERENCES ${quoteIdentifier(snakeCase(target.name))} (${quoteIdentifier(snakeCase(target.key))});`,
        ""
      );
    }
  }

  if (entityList.some(entity => entity.features?.audit?.enabled !== false && entity.features?.audit?.history && entity.features.audit.history !== "none")) {
    lines.push(
      'CREATE TABLE "entity_history" (',
      '  "history_id" bigint GENERATED ALWAYS AS IDENTITY,',
      '  "entity_name" text NOT NULL,',
      '  "record_id" uuid NOT NULL,',
      '  "action" text NOT NULL,',
      '  "recorded_at" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,',
      '  "actor" text NOT NULL,',
      '  "record" jsonb NOT NULL,',
      '  CONSTRAINT "pk_entity_history" PRIMARY KEY ("history_id"),',
      '  CONSTRAINT "ck_entity_history_action" CHECK ("action" IN (\'create\', \'update\', \'delete\', \'transition\'))',
      ");",
      "",
      'CREATE INDEX "ix_entity_history_record" ON "entity_history" ("entity_name", "record_id", "recorded_at");',
      ""
    );
  }

  lines.push("COMMIT;", "");
  return lines.join("\n");
}

