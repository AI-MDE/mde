import { grammars } from './grammar'; import type { MarkdownConcept,ValidationIssue } from './types';
export function validateConcept(c:MarkdownConcept):ValidationIssue[]{const out:ValidationIssue[]=[];const g=grammars[c.type];if(!g){out.push({severity:'warning',code:'UNKNOWN_TYPE',message:`No registered grammar for concept type "${c.type}".`});return out}
 for(const name of g.required)if(!c.section(name))out.push({severity:'error',code:'MISSING_SECTION',section:name,message:`Required section "${name}" is missing.`});
 const seen=new Set<string>();for(const s of c.sections){const k=s.canonicalName.toLowerCase();if(seen.has(k))out.push({severity:'error',code:'DUPLICATE_SECTION',section:s.canonicalName,message:`Section "${s.canonicalName}" appears more than once.`});seen.add(k);if(!g.canonical.some(x=>x.toLowerCase()===k))out.push({severity:'warning',code:'UNKNOWN_SECTION',section:s.name,message:`Unknown section "${s.name}" is preserved.`})}
 return out}
