#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const wd = process.cwd();
const appRoot = wd;// path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const entries = value => object(value) ? Object.entries(value) : [];
const named = value => typeof value === 'string' && value.trim().length > 0;

/** Static validation only: does not prove that the runtime enforces business policies. */
export function validateEntities({ directory, metamodel }) {
  const errors = [];
  const entities = new Map();
  const error = (file, location, message) => errors.push({ file, location, message });
  let files;
  try {
    files = fs.readdirSync(directory, { withFileTypes: true })
      .filter(f => f.isFile() && f.name.endsWith('.json')).map(f => f.name).sort();
  } catch (cause) {
    error(directory, '$', cause.message);
    return { valid: false, files: 0, entities: 0, references: 0, errors };
  }
  if (!files.length) error(directory, '$', 'No entity JSON files found.');
  for (const file of files) {
    let entity;
    try { entity = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')); }
    catch (cause) { error(file, '$', `Invalid JSON: ${cause.message}`); continue; }
    if (!object(entity)) { error(file, '$', 'Entity must be an object.'); continue; }
    if (Object.hasOwn(entity, 'children')) error(file, 'children', 'Legacy field: rename to relationships. Do not declare both fields.');
    for (const property of metamodel.required || []) {
      if (!Object.hasOwn(entity, property)) error(file, property, 'Required by the entity meta-model.');
    }
    for (const [property, spec] of entries(metamodel.properties)) {
      if (!Object.hasOwn(entity, property)) continue;
      const value = entity[property];
      if (Object.hasOwn(spec, 'const') && value !== spec.const) error(file, property, `Must equal ${JSON.stringify(spec.const)}.`);
      if (spec.type && !(spec.type === 'object' ? object(value) : spec.type === 'array' ? Array.isArray(value) : typeof value === spec.type)) {
        error(file, property, `Must be ${spec.type}.`);
      }
    }
    if (!named(entity.name)) { error(file, 'name', 'Must be a nonempty entity name.'); continue; }
    if (entities.has(entity.name)) { error(file, 'name', `Duplicate entity name ${entity.name}.`); continue; }
    entities.set(entity.name, { entity, file });
  }

  let references = 0;
  for (const [name, { entity: e, file }] of entities) {
    const fail = (location, message) => error(file, location, message);
    const attribute = field => object(e.attributes) && Object.hasOwn(e.attributes, field);
    if (!named(e.key) || !attribute(e.key)) fail('key', 'Must name a declared attribute.');
    if (e.display !== undefined && !attribute(e.display)) fail('display', 'Must name a declared attribute.');
    for (const [field, spec] of entries(e.attributes)) {
      const loc = `attributes.${field}`;
      if (!object(spec)) { fail(loc, 'Must be an attribute object.'); continue; }
      if (!named(spec.type)) fail(`${loc}.type`, 'Must declare an attribute type.');
      for (const flag of ['required', 'generated', 'readOnly']) {
        if (spec[flag] !== undefined && typeof spec[flag] !== 'boolean') fail(`${loc}.${flag}`, 'Must be boolean.');
      }
      if (spec.type === 'enum') {
        if (!Array.isArray(spec.values) || !spec.values.length || new Set(spec.values).size !== spec.values.length) fail(`${loc}.values`, 'Must contain distinct enum values.');
        if (spec.default !== undefined && !spec.values?.includes?.(spec.default)) fail(`${loc}.default`, 'Must be a declared enum value.');
      }
      if (spec.type !== 'reference') continue;
      references++;
      const target = entities.get(spec.entity)?.entity;
      if (!target) fail(`${loc}.entity`, `Unknown reference target ${spec.entity}.`);
      const expected = spec.required === true ? '1' : '0..1';
      if (spec.cardinality !== expected) fail(`${loc}.cardinality`, `Must be ${expected} for this ${spec.required === true ? 'required' : 'optional'} reference.`);
      if (target) {
        const inverse = entries(target.relationships).filter(([, c]) => object(c) && c.entity === name && c.foreignKey === field);
        if (inverse.length !== 1) fail(loc, `Expected exactly one inverse collection on ${spec.entity}; found ${inverse.length}.`);
      }
    }
    for (const [collection, spec] of entries(e.relationships)) {
      const loc = `relationships.${collection}`;
      if (!object(spec)) { fail(loc, 'Must be a relationship object.'); continue; }
      const child = entities.get(spec.entity)?.entity;
      if (!child) fail(`${loc}.entity`, `Unknown related entity ${spec.entity}.`);
      else {
        const inverse = child.attributes?.[spec.foreignKey];
        if (!object(inverse) || inverse.type !== 'reference' || inverse.entity !== name) {
          fail(`${loc}.foreignKey`, `Must name a reference on ${spec.entity} back to ${name}.`);
        }
      }
      if (!['association', 'composition'].includes(spec.ownership)) fail(`${loc}.ownership`, 'Must be association or composition.');
      if (spec.cardinality !== '0..*') fail(`${loc}.cardinality`, 'Expected 0..* for an optional reverse collection.');
      if (!named(spec.label)) fail(`${loc}.label`, 'Must declare a business-facing label.');
    }
    const checkRules = (rules, loc) => {
      if (rules === undefined) return;
      if (!Array.isArray(rules)) { fail(loc, 'Must be an array of rule names.'); return; }
      for (const rule of rules) if (!named(rule) || !Object.hasOwn(e.rules || {}, rule)) fail(loc, `Unknown rule ${rule}.`);
    };
    for (const [rule, spec] of entries(e.rules)) if (!object(spec)) fail(`rules.${rule}`, 'Must be a rule object.');
    for (const [op, spec] of entries(e.operations)) {
      const loc = `operations.${op}`;
      if (!object(spec)) { fail(loc, 'Must be an operation object.'); continue; }
      if (!['create', 'get', 'list', 'update', 'delete', 'custom', 'transition', 'method'].includes(spec.action)) fail(`${loc}.action`, 'Unknown or missing runtime action.');
      checkRules(spec.rules, `${loc}.rules`);
      if (spec.action === 'transition' && !Object.hasOwn(e.transitions || {}, spec.transition)) fail(`${loc}.transition`, `Unknown transition ${spec.transition}.`);
      if (spec.create !== undefined && (!object(spec.create) || !entities.has(spec.create.entity))) fail(`${loc}.create`, 'Must target a declared entity.');
      for (const [parameter, definition] of entries(spec.parameters)) {
        if (!object(definition)) fail(`${loc}.parameters.${parameter}`, 'Must be a parameter object.');
        else if (definition.type === 'reference' && !entities.has(definition.entity)) fail(`${loc}.parameters.${parameter}.entity`, 'Unknown reference target.');
      }
    }
    if (e.states !== undefined || e.stateAttribute !== undefined || e.transitions !== undefined) {
      const states = object(e.states?.values) ? e.states.values : {};
      const stateSpec = e.attributes?.[e.stateAttribute];
      if (!attribute(e.stateAttribute) || stateSpec?.type !== 'enum') fail('stateAttribute', 'Must name an enum attribute.');
      if (!Object.hasOwn(states, e.states?.initial)) fail('states.initial', 'Must name a declared state.');
      if (stateSpec?.default !== e.states?.initial) fail('states.initial', 'Must match the state attribute default.');
      if (!Array.isArray(stateSpec?.values) || JSON.stringify([...stateSpec.values].sort()) !== JSON.stringify(Object.keys(states).sort())) fail('states.values', 'Must match the state attribute enum values.');
      for (const [transition, spec] of entries(e.transitions)) {
        const loc = `transitions.${transition}`;
        if (!object(spec)) { fail(loc, 'Must be a transition object.'); continue; }
        if (!Array.isArray(spec.from) || !spec.from.length) fail(`${loc}.from`, 'Must be a nonempty array of source states.');
        else for (const state of spec.from) {
          if (!Object.hasOwn(states, state)) fail(`${loc}.from`, `Unknown state ${state}.`);
          else if (states[state]?.terminal) fail(`${loc}.from`, `Terminal state ${state} cannot have outgoing transitions.`);
        }
        if (!Object.hasOwn(states, spec.to)) fail(`${loc}.to`, `Unknown state ${spec.to}.`);
        checkRules(spec.rules, `${loc}.rules`);
      }
    }
  }
  return { valid: errors.length === 0, files: files.length, entities: entities.size, references, errors };
}

function main(args) {
  const options = { config: path.join(appRoot, 'app.json'), metamodel: fileURLToPath(new URL('../mde/method/metamodel/entity.json', import.meta.url)) };
  let json = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help') {
      console.log('Usage: node scripts/validate-entities.mjs [--config app.json] [--entities directory] [--metamodel entity.json] [--json]\nRelative CLI paths resolve from the working directory. Entity paths in app.json resolve from that file.');
      return;
    }
    if (arg === '--json') { json = true; continue; }
    if (!['--config', '--entities', '--metamodel'].includes(arg) || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Unknown option or missing value: ${arg}`);
    options[arg.slice(2)] = path.resolve(args[++i]);
  }
  const model = JSON.parse(fs.readFileSync(options.metamodel, 'utf8'));
  if (!object(model.properties) || !Array.isArray(model.required)) throw new Error('Invalid entity meta-model: properties and required are necessary.');
  let directory = options.entities;
  if (!directory) {
    const config = JSON.parse(fs.readFileSync(options.config, 'utf8'));
    if (!named(config.knowledge?.entities)) throw new Error('Configuration must declare knowledge.entities.');
    directory = path.resolve(path.dirname(options.config), config.knowledge.entities);
  }
  const report = validateEntities({ directory, metamodel: model });
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    for (const issue of report.errors) console.error(`${issue.file}:${issue.location}: ${issue.message}`);
    console.log(`${report.valid ? 'PASS' : 'FAIL'}: ${report.files} files, ${report.entities} entities, ${report.references} references, ${report.errors.length} errors.`);
  }
  if (!report.valid) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(`Validation could not run: ${error.message}`); process.exitCode = 2; }
}
