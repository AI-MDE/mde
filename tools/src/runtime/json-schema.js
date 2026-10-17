// Runtime import boundary: the JSON Schema validator, for the draft 2020-12 subset the Method's
// schemas use. Plain JavaScript, so the mde CLI's checks use the one the model loader uses: a design
// the checks call valid is one the runtime loads.

/** Validates a value against a JSON Schema (the draft 2020-12 subset the Method's schemas use); returns the problems. */
export function validateJson(value, schema) {
  const problems = [];
  const resolve = (s) => (s?.$ref ? resolve(s.$ref.split('/').slice(1).reduce((o, k) => o[k], schema)) : s);
  // Whether v passes x, without keeping the problems found on the way.
  const passes = (v, x, at) => { const n = problems.length; walk(v, x, at); const ok = problems.length === n; problems.length = n; return ok; };
  const walk = (v, s, at) => {
    s = resolve(s);
    if (s.oneOf) {
      const passing = s.oneOf.filter((x) => passes(v, x, at));
      if (passing.length !== 1) problems.push(`${at}: matches ${passing.length} of its alternatives, not one`);
      return;
    }
    if (s.anyOf && !s.anyOf.some((x) => passes(v, x, at))) { problems.push(`${at}: matches none of its alternatives`); return; }
    for (const x of s.allOf || []) walk(v, x, at);
    if (s.not && passes(v, s.not, at)) problems.push(`${at}: has ${[].concat(resolve(s.not).required || []).join(', ') || 'a form it must not have'}, which it must not`);
    if (s.if) { if (passes(v, s.if, at)) { if (s.then) walk(v, s.then, at); } else if (s.else) walk(v, s.else, at); }
    if ('const' in s && v !== s.const) problems.push(`${at}: must be ${JSON.stringify(s.const)}`);
    if (s.enum && !s.enum.includes(v)) problems.push(`${at}: must be one of ${s.enum.join(', ')}`);
    const type = v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
    const types = [].concat(s.type ?? []);
    if (types.length && !types.includes(type) && !(types.includes('number') && type === 'integer')) { problems.push(`${at}: must be ${types.join(' or ')}, is ${type}`); return; }
    if (type === 'string' && s.minLength && v.length < s.minLength) problems.push(`${at}: must not be empty`);
    if (type === 'string' && s.pattern && !new RegExp(s.pattern).test(v)) problems.push(`${at}: "${v}" is not of the form ${s.pattern}`);
    if (type === 'integer' && ((s.minimum ?? -Infinity) > v || (s.maximum ?? Infinity) < v)) problems.push(`${at}: ${v} is out of range`);
    if (type === 'array') { if (s.minItems && v.length < s.minItems) problems.push(`${at}: needs at least ${s.minItems}`); if (s.items) v.forEach((x, i) => walk(x, s.items, `${at}[${i}]`)); }
    if (type === 'object') {
      for (const k of s.required || []) if (!(k in v)) problems.push(`${at}: has no ${k}`);
      if (s.minProperties && Object.keys(v).length < s.minProperties) problems.push(`${at}: needs at least ${s.minProperties} entries`);
      for (const [k, x] of Object.entries(v)) {
        if (s.propertyNames) walk(k, s.propertyNames, `${at}.${k} (name)`);
        if (s.properties?.[k]) walk(x, s.properties[k], `${at}.${k}`);
        else if (s.additionalProperties === false) problems.push(`${at}: has an unexpected ${k}`);
        else if (s.additionalProperties && typeof s.additionalProperties === 'object') walk(x, s.additionalProperties, `${at}.${k}`);
      }
    }
  };
  walk(value, schema, '');
  return problems;
}
