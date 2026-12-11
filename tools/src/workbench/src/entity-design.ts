import type { EntityMap, SourceMap, ModelField, EntityDefinition } from "@omnibuilder/runtime/model-types";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { validateArchitecture } from "@omnibuilder/runtime/meta";
import { RULE_CONDITIONS } from "@omnibuilder/runtime/meta";

export class EntityDesignService {
  entities: EntityMap;
  useCases: SourceMap<Record<string, any>>;
  getArchitecture: () => any;
  getRoles: () => any;
  entityFeatures: Map<string, any>;
  constructor({ entities, useCases, architecture, roles, entityFeatures }) {
    this.entities = entities;
    this.useCases = useCases;
    this.getArchitecture = architecture;
    this.getRoles = roles ?? (() => ({ actors: [] }));
    this.entityFeatures = entityFeatures ?? new Map();
  }

  propose(name: string, changes: Partial<EntityDefinition>) {
    if (Object.hasOwn(changes, "children")) throw new EntityDesignError("Use relationships instead of children.", 400, [{ section: "relationships", field: "children", message: "Rename children to relationships before saving." }]);
    const entity = this.entities.get(name);
    if (!entity) throw new EntityDesignError(`Entity “${name}” was not found.`, 404, [{ section: "entity", field: name, message: "The entity does not exist." }]);
    const proposed = { ...entity };
    const schema = this.#schema();
    for (const section of Object.keys(schema.sections)) if (changes[section] !== undefined) proposed[section] = changes[section];
    if (changes.features !== undefined) proposed.features = changes.features && typeof changes.features === "object" && !Array.isArray(changes.features) ? { ...changes.features } : changes.features;
    if (changes.stateAttribute !== undefined) proposed.stateAttribute = changes.stateAttribute || undefined;
    return { entity, proposed, requestedKey: changes.key, sourceFile: this.entities.sourceFiles?.get(name), schema };
  }

  check(name: string, proposal: ReturnType<EntityDesignService["propose"]>) {
    const { entity, proposed, sourceFile, schema } = proposal;
    const violations = [];
    if (!sourceFile) violations.push(this.#violation("entity", name, `The source file for “${name}” is unavailable.`));
    if (proposal.requestedKey !== undefined && proposal.requestedKey !== entity.key) violations.push(this.#violation("key", "key", "Changing the system key requires a data migration and is not supported here."));
    if (!proposed.attributes?.[entity.key]) violations.push(this.#violation("attributes", entity.key, `The system-key attribute “${entity.key}” must remain declared.`));
    if (proposed.stateAttribute && !proposed.attributes?.[proposed.stateAttribute]) violations.push(this.#violation("states", "stateAttribute", `State attribute “${proposed.stateAttribute}” is not declared on ${name}.`));
    for (const [section, expectedType] of Object.entries(schema.sections)) {
      const value = proposed[section];
      const invalid = expectedType === "array" ? !Array.isArray(value) : !value || Array.isArray(value) || typeof value !== "object";
      if (value !== undefined && invalid) violations.push(this.#violation(section, section, expectedType === "array" ? `${this.#label(section)} must be an ordered list.` : `${this.#label(section)} must be a named collection.`));
    }
    for (const [ruleName, rule] of Object.entries(proposed.rules ?? {})) {
      if (!rule || Array.isArray(rule) || typeof rule !== "object") { violations.push(this.#violation("rules", ruleName, `Rule “${ruleName}” must be a definition.`)); continue; }
      const kind = rule.kind ?? (rule.forbid ? "constraint" : "precondition");
      if (!["precondition", "constraint"].includes(kind)) violations.push(this.#violation("rules", `${ruleName}.kind`, `Rule “${ruleName}” has unknown kind “${kind}”.`));
      if (!rule.message?.trim()) violations.push(this.#violation("rules", `${ruleName}.message`, `Rule “${ruleName}” needs a business message.`));
      for (const section of ["when", "forbid"]) if (rule[section] !== undefined) {
        if (!rule[section] || Array.isArray(rule[section]) || typeof rule[section] !== "object") { violations.push(this.#violation("rules", `${ruleName}.${section}`, `${this.#label(section)} must be a named condition collection.`)); continue; }
        for (const [field, condition] of Object.entries<{ condition?: string; value?: unknown }>(rule[section])) {
          if (!proposed.attributes?.[field]) violations.push(this.#violation("rules", `${ruleName}.${section}.${field}`, `Rule “${ruleName}” refers to unknown attribute “${field}”.`));
          if (section !== "when" || condition === null || typeof condition !== "object") continue;
          const spec = RULE_CONDITIONS[condition.condition];
          if (!spec) { violations.push(this.#violation("rules", `${ruleName}.when.${field}`, `Unknown condition “${condition.condition}”; supported: ${Object.keys(RULE_CONDITIONS).join(", ")}.`)); continue; }
          if (spec.operand && (condition.value === undefined || condition.value === "")) violations.push(this.#violation("rules", `${ruleName}.when.${field}`, `Condition “${condition.condition}” needs a value to compare against.`));
        }
      }
      if (kind === "precondition" && rule.forbid) violations.push(this.#violation("rules", `${ruleName}.forbid`, `Precondition “${ruleName}” cannot declare a constraint.`));
      if (kind === "constraint" && !rule.forbid) violations.push(this.#violation("rules", `${ruleName}.forbid`, `Constraint “${ruleName}” must declare what is forbidden.`));
      for (const [field, condition] of Object.entries<string | { condition?: string; value?: unknown }>(rule.forbid ?? {})) {
        const conditionName = typeof condition === "string" ? condition : condition?.condition, spec = RULE_CONDITIONS[conditionName];
        if (!spec) { violations.push(this.#violation("rules", `${ruleName}.forbid.${field}`, `Unknown condition “${conditionName}”; supported: ${Object.keys(RULE_CONDITIONS).join(", ")}.`)); continue; }
        const operand = typeof condition === "string" ? undefined : condition?.value;
        if (spec.operand && (operand === undefined || operand === "")) violations.push(this.#violation("rules", `${ruleName}.forbid.${field}`, `Condition “${conditionName}” needs a value to compare against.`));
        if (!spec.operand && operand !== undefined) violations.push(this.#violation("rules", `${ruleName}.forbid.${field}`, `Condition “${conditionName}” does not take a value.`));
      }
    }
    const declaredActors = this.getRoles().actors || [];
    for (const [operationName, byRole] of Object.entries(proposed.authorization ?? {})) {
      if (!proposed.operations?.[operationName]) violations.push(this.#violation("authorization", operationName, `Authorization refers to unknown operation “${operationName}”.`));
      if (!byRole || Array.isArray(byRole) || typeof byRole !== "object") { violations.push(this.#violation("authorization", operationName, `Authorization for “${operationName}” must be a named collection of roles.`)); continue; }
      for (const [roleName, value] of Object.entries(byRole)) {
        if (!declaredActors.includes(roleName)) violations.push(this.#violation("authorization", `${operationName}.${roleName}`, `Authorization refers to unknown role “${roleName}”.`));
        if (typeof value === "string") { if (!["Yes", "No", "Conditional"].includes(value)) violations.push(this.#violation("authorization", `${operationName}.${roleName}`, `Authorization value must be Yes, No, or Conditional.`)); continue; }
        if (!value || Array.isArray(value) || typeof value !== "object") { violations.push(this.#violation("authorization", `${operationName}.${roleName}`, `Authorization for “${operationName}.${roleName}” must be Yes, No, or a Conditional definition.`)); continue; }
        if (value.value !== "Conditional") violations.push(this.#violation("authorization", `${operationName}.${roleName}`, `Only Conditional authorization needs a definition; use the plain value for Yes or No.`));
        const hasRule = value.rule !== undefined, hasExpression = value.expression !== undefined;
        if (hasRule === hasExpression) violations.push(this.#violation("authorization", `${operationName}.${roleName}`, `Conditional authorization for “${operationName}.${roleName}” needs exactly one of a rule or an expression.`));
        if (hasRule && !proposed.rules?.[value.rule]) violations.push(this.#violation("authorization", `${operationName}.${roleName}`, `Authorization refers to unknown rule “${value.rule}”.`));
        if (hasExpression && !value.expression?.trim()) violations.push(this.#violation("authorization", `${operationName}.${roleName}`, `Authorization expression for “${operationName}.${roleName}” cannot be blank.`));
      }
    }
    const states = proposed.states;
    if (states && !Array.isArray(states) && typeof states === "object") {
      const declared = this.#stateNames(states.values), enriched = !Array.isArray(states.values);
      if (states.values !== undefined && !declared) violations.push(this.#violation("states", "values", "States must be a list of names or a named collection of state definitions."));
      if (declared) {
        for (const [stateName, definition] of Object.entries(declared)) {
          if (!stateName.trim()) violations.push(this.#violation("states", "values", "A state name cannot be blank."));
          if (definition === null || Array.isArray(definition) || typeof definition !== "object") violations.push(this.#violation("states", `values.${stateName}`, `State “${stateName}” must be a definition.`));
          else if (definition.terminal !== undefined && typeof definition.terminal !== "boolean") violations.push(this.#violation("states", `values.${stateName}.terminal`, `State “${stateName}” must be marked terminal with true or false.`));
        }
        if (states.initial === undefined) violations.push(this.#violation("states", "initial", "Declare the state every new record starts in."));
        else if (!(states.initial in declared)) violations.push(this.#violation("states", "initial", `Initial state “${states.initial}” is not a declared state.`));
        const stateSpec = proposed.stateAttribute ? proposed.attributes?.[proposed.stateAttribute] : undefined;
        if (stateSpec && stateSpec.default !== undefined && states.initial !== undefined && stateSpec.default !== states.initial) violations.push(this.#violation("states", "initial", `Initial state “${states.initial}” disagrees with the default of “${proposed.stateAttribute}” (“${stateSpec.default}”).`));
        if (!proposed.stateAttribute) violations.push(this.#violation("states", "stateAttribute", "Declare which attribute holds the state before defining states."));
        const reached = new Set();
        for (const [transitionName, transition] of Object.entries(proposed.transitions ?? {})) {
          if (!transition || Array.isArray(transition) || typeof transition !== "object") { violations.push(this.#violation("transitions", transitionName, `Transition “${transitionName}” must be a definition.`)); continue; }
          if (!Array.isArray(transition.from) || !transition.from.length) violations.push(this.#violation("transitions", `${transitionName}.from`, `Transition “${transitionName}” must list at least one state it starts from.`));
          else for (const from of transition.from) {
            if (!(from in declared)) violations.push(this.#violation("transitions", `${transitionName}.from`, `Transition “${transitionName}” starts from unknown state “${from}”.`));
            else if (declared[from]?.terminal) violations.push(this.#violation("transitions", `${transitionName}.from`, `Transition “${transitionName}” cannot leave “${from}”, which is a final state.`));
          }
          if (typeof transition.to !== "string" || !transition.to.trim()) violations.push(this.#violation("transitions", `${transitionName}.to`, `Transition “${transitionName}” must declare the state it moves to.`));
          else if (!(transition.to in declared)) violations.push(this.#violation("transitions", `${transitionName}.to`, `Transition “${transitionName}” moves to unknown state “${transition.to}”.`));
          else { reached.add(transition.to); if (transition.from?.includes?.(transition.to)) violations.push(this.#violation("transitions", `${transitionName}.to`, `Transition “${transitionName}” moves “${transition.to}” to itself.`)); }
          for (const ruleName of transition.rules ?? []) if (!proposed.rules?.[ruleName]) violations.push(this.#violation("transitions", `${transitionName}.rules`, `Transition “${transitionName}” refers to unknown rule “${ruleName}”.`));
        }
        for (const [stateName, definition] of Object.entries(declared)) {
          if (stateName !== states.initial && !reached.has(stateName)) violations.push(this.#violation("states", `values.${stateName}`, `State “${stateName}” cannot be reached by any transition.`));
          if (enriched && !definition?.terminal && !Object.values(proposed.transitions ?? {}).some(transition => transition?.from?.includes?.(stateName))) violations.push(this.#violation("states", `values.${stateName}`, `State “${stateName}” has no way out; give it a transition or mark it final.`));
        }
      }
    }
    if (proposed.features !== undefined) {
      if (!proposed.features || Array.isArray(proposed.features) || typeof proposed.features !== "object") violations.push(this.#violation("features", "features", "Features must be a named collection."));
      else for (const [featureName, config] of Object.entries(proposed.features)) {
        const catalogFeature = this.entityFeatures.get(featureName);
        if (!catalogFeature) { violations.push(this.#violation("features", featureName, `“${featureName}” is not a declared feature for entities.`)); continue; }
        if (config === null || Array.isArray(config) || typeof config !== "object") { violations.push(this.#violation("features", featureName, `Feature “${catalogFeature.label || featureName}” must be a definition.`)); continue; }
        if (typeof config.enabled !== "boolean") violations.push(this.#violation("features", `${featureName}.enabled`, `Feature “${catalogFeature.label || featureName}” must be enabled or disabled.`));
        for (const [optionName, optionValue] of Object.entries(config).filter(([key]) => key !== "enabled")) {
          const optionSpec = catalogFeature.options?.[optionName];
          if (!optionSpec) { violations.push(this.#violation("features", `${featureName}.${optionName}`, `Feature “${catalogFeature.label || featureName}” has no option “${optionName}”.`)); continue; }
          if (optionSpec.type === "boolean" && typeof optionValue !== "boolean") violations.push(this.#violation("features", `${featureName}.${optionName}`, `Option “${optionName}” must be true or false.`));
          if (optionSpec.type === "enum" && !optionSpec.values.includes(optionValue)) violations.push(this.#violation("features", `${featureName}.${optionName}`, `Option “${optionName}” must be one of: ${optionSpec.values.join(", ")}.`));
          if (optionSpec.type === "string" && typeof optionValue !== "string") violations.push(this.#violation("features", `${featureName}.${optionName}`, `Option “${optionName}” must be text.`));
          if (optionSpec.type === "number" && typeof optionValue !== "number") violations.push(this.#violation("features", `${featureName}.${optionName}`, `Option “${optionName}” must be a number.`));
        }
      }
    }
    for (const [field, spec] of [...Object.entries(proposed.attributes ?? {}).filter(([, value]) => value.type === "reference"), ...Object.entries(proposed.relationships ?? {})]) {
      if (spec.cardinality !== undefined && !schema.cardinalities?.includes(spec.cardinality)) violations.push(this.#violation("relationships", `${field}.cardinality`, `Relationship “${field}” has unsupported cardinality “${spec.cardinality}”.`));
    }
    if (!violations.length) {
      const proposedEntities = new Map(this.entities);
      proposedEntities.set(name, proposed);
      const findings = validateArchitecture(this.getArchitecture(), proposedEntities, this.useCases);
      for (const finding of findings.filter(value => value.status === "Fail")) {
        const [subjectEntity, field = finding.subject] = finding.subject.split(".");
        violations.push(this.#violation(subjectEntity === name ? this.#sectionFor(proposed, field) : "relationships", field, finding.message));
      }
      if (!violations.length) return { ...proposal, findings };
    }
    throw new EntityDesignError(`The ${name} design has ${violations.length} issue${violations.length === 1 ? "" : "s"}.`, 400, violations);
  }

  commit(name, checked) {
    const { proposed, sourceFile, findings } = checked;
    const temporaryFile = path.join(path.dirname(sourceFile), `.${path.basename(sourceFile)}.${randomUUID()}.tmp`);
    try {
      fs.writeFileSync(temporaryFile, JSON.stringify(proposed, null, 2));
      fs.renameSync(temporaryFile, sourceFile);
    } catch (error) {
      if (fs.existsSync(temporaryFile)) fs.unlinkSync(temporaryFile);
      throw new EntityDesignError(`The ${name} design could not be saved safely: ${error.message}`, 500, [this.#violation("entity", name, "The design file was not changed.")]);
    }
    this.entities.set(name, proposed);
    return { entity: proposed, findings };
  }

  update(name, changes) { return this.commit(name, this.check(name, this.propose(name, changes))); }
  #schema() {
    const schema = this.getArchitecture().entityDesign;
    if (!schema?.sections || !Object.keys(schema.sections).length) throw new EntityDesignError("Entity design configuration is unavailable.", 500, [this.#violation("architecture", "entityDesign", "Define editable sections in the architecture artifact.")]);
    return schema;
  }
  #stateNames(values): Record<string, { terminal?: boolean }> | null {
    if (Array.isArray(values)) return values.every(value => typeof value === "string") ? Object.fromEntries(values.map(value => [value, {}])) : undefined;
    if (values && typeof values === "object") return values;
    return undefined;
  }
  #violation(section, field, message) { return { section, field, message }; }
  #label(value) { return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, letter => letter.toUpperCase()); }
  #sectionFor(entity, field) { return entity.attributes?.[field] ? "attributes" : entity.relationships?.[field] ? "relationships" : entity.operations?.[field] ? "operations" : "entity"; }
}

export class EntityDesignError extends Error {
  status: number;
  violations: unknown[];
  constructor(message, status = 400, violations = []) { super(message); this.status = status; this.violations = violations; }
}
