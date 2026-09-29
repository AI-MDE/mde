import { describe,expect,it } from 'vitest'; import { readConcept,validateConcept } from '../src/index';
const md=`---\ntype: entity\ntitle: Employee\n---\n# Employee\n\n## Purpose\nRepresents an employee.\n\n## Attributes\n| Name | Type |\n|---|---|\n| name | string |\n\n## Relationships\n- [Department](department.md)\n\n## Operations\n- Create\n\n## Rules\n- [Unique Email](../rules/unique-email.md)\n\n## Custom Extension\nPreserve me.\n`;
describe('markdown DSL reader',()=>{it('reads identity and semantic sections',()=>{const c=readConcept(md,'employee.md');expect(c.type).toBe('entity');expect(c.section('Attributes')?.markdown).toContain('| name |');expect(c.links()).toHaveLength(2)});it('preserves unknown sections and validates grammar',()=>{const c=readConcept(md);expect(c.section('Custom Extension')).toBeTruthy();expect(validateConcept(c).filter(x=>x.severity==='error')).toHaveLength(0);expect(validateConcept(c).some(x=>x.code==='UNKNOWN_SECTION')).toBe(true)})});
it('recognizes architecture topics from the method grammar', () => {
 const concept = readConcept(`---\ntype: architecture\ntitle: Persistence\n---\n# Persistence\n\n## Decision or principle\nUse repository boundaries.\n\n## Constraints / rules\nKeep transport independent of storage.\n`);
 expect(validateConcept(concept)).toEqual([]);
});
it('requires a title for the stricter MDEX DSL contract', () => {
 expect(() => readConcept('---\ntype: entity\n---\n# Employee')).toThrow(/type and title/);
});
